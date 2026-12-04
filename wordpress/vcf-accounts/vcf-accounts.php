<?php
/**
 * Plugin Name:       VCF Accounts
 * Description:       Site accounts for vicecityfiles.com: passwordless sign-in tokens, Google/Discord account links and interactive-map progress. Called only by the Next.js site (server to server).
 * Version:           1.0.0
 * Requires at least: 6.0
 * Requires PHP:      7.4
 * Author:            Vice City Files
 * License:           GPL-2.0-or-later
 *
 * Setup: add this line to wp-config.php (the same value as VCF_WP_SHARED_SECRET in the Next.js env):
 *   define( 'VCF_WP_SHARED_SECRET', 'a-long-random-string' );
 *
 * Every route lives under /wp-json/vcf/v1/ and requires the X-VCF-Secret header. Browsers never call
 * these routes directly; the Next.js server does, after checking the visitor's session.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

const VCF_ACCOUNTS_DB_VERSION = '1';
const VCF_TOKEN_TTL           = 900; // 15 minutes
const VCF_MAX_ID_LENGTH       = 64;
const VCF_MAX_PROGRESS_BATCH  = 500;

/* ------------------------------------------------------------------------------------------------
 * Install
 * --------------------------------------------------------------------------------------------- */

function vcf_accounts_install() {
	global $wpdb;
	require_once ABSPATH . 'wp-admin/includes/upgrade.php';

	$charset = $wpdb->get_charset_collate();
	$tokens  = $wpdb->prefix . 'vcf_login_tokens';
	$progress = $wpdb->prefix . 'vcf_map_progress';

	dbDelta(
		"CREATE TABLE {$tokens} (
			id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
			email varchar(254) NOT NULL,
			token_hash char(64) NOT NULL,
			expires_at datetime NOT NULL,
			used_at datetime DEFAULT NULL,
			created_at datetime NOT NULL,
			PRIMARY KEY  (id),
			UNIQUE KEY token_hash (token_hash),
			KEY email (email)
		) {$charset};"
	);

	dbDelta(
		"CREATE TABLE {$progress} (
			user_id bigint(20) unsigned NOT NULL,
			map_slug varchar(64) NOT NULL,
			location_id varchar(64) NOT NULL,
			found_at datetime NOT NULL,
			PRIMARY KEY  (user_id,map_slug,location_id),
			KEY user_map (user_id,map_slug)
		) {$charset};"
	);

	update_option( 'vcf_accounts_db_version', VCF_ACCOUNTS_DB_VERSION );
}
register_activation_hook( __FILE__, 'vcf_accounts_install' );

add_action(
	'plugins_loaded',
	function () {
		if ( get_option( 'vcf_accounts_db_version' ) !== VCF_ACCOUNTS_DB_VERSION ) {
			vcf_accounts_install();
		}
	}
);

/* Clean up used and expired tokens once a day. */
add_action(
	'vcf_accounts_cleanup',
	function () {
		global $wpdb;
		$wpdb->query(
			$wpdb->prepare(
				"DELETE FROM {$wpdb->prefix}vcf_login_tokens WHERE expires_at < %s",
				gmdate( 'Y-m-d H:i:s', time() - DAY_IN_SECONDS )
			)
		);
	}
);
add_action(
	'init',
	function () {
		if ( ! wp_next_scheduled( 'vcf_accounts_cleanup' ) ) {
			wp_schedule_event( time() + HOUR_IN_SECONDS, 'daily', 'vcf_accounts_cleanup' );
		}
	}
);
register_deactivation_hook(
	__FILE__,
	function () {
		wp_clear_scheduled_hook( 'vcf_accounts_cleanup' );
	}
);

/* ------------------------------------------------------------------------------------------------
 * Helpers
 * --------------------------------------------------------------------------------------------- */

function vcf_accounts_authorized( WP_REST_Request $request ) {
	if ( ! defined( 'VCF_WP_SHARED_SECRET' ) || strlen( (string) VCF_WP_SHARED_SECRET ) < 32 ) {
		return new WP_Error( 'vcf_not_configured', 'VCF_WP_SHARED_SECRET is missing or shorter than 32 characters.', array( 'status' => 503 ) );
	}
	$given = (string) $request->get_header( 'x-vcf-secret' );
	if ( '' === $given || ! hash_equals( (string) VCF_WP_SHARED_SECRET, $given ) ) {
		return new WP_Error( 'vcf_forbidden', 'Forbidden.', array( 'status' => 403 ) );
	}
	return true;
}

function vcf_now() {
	return gmdate( 'Y-m-d H:i:s' );
}

function vcf_default_display_name( $user_id ) {
	return 'Investigator #' . (int) $user_id;
}

/** The public shape of a user returned to the Next.js site. */
function vcf_user_payload( WP_User $user ) {
	$name = trim( (string) $user->display_name );
	return array(
		'id'          => (int) $user->ID,
		'email'       => (string) $user->user_email,
		'displayName' => '' !== $name ? $name : vcf_default_display_name( $user->ID ),
		'createdAt'   => mysql_to_rfc3339( $user->user_registered ),
		'providers'   => array_values(
			array_filter(
				array(
					get_user_meta( $user->ID, 'vcf_google_sub', true ) ? 'google' : null,
					get_user_meta( $user->ID, 'vcf_discord_id', true ) ? 'discord' : null,
				)
			)
		),
	);
}

/** Sign-in may only manage ordinary member accounts, never staff accounts. */
function vcf_is_member_account( WP_User $user ) {
	return ! user_can( $user, 'edit_posts' ) && ! user_can( $user, 'manage_options' );
}

function vcf_find_or_create_user_by_email( $email ) {
	$user = get_user_by( 'email', $email );
	if ( $user ) {
		return $user;
	}

	$base  = sanitize_user( strstr( $email, '@', true ), true );
	$base  = '' !== $base ? substr( $base, 0, 40 ) : 'investigator';
	$login = $base;
	$n     = 1;
	while ( username_exists( $login ) ) {
		$login = $base . '-' . wp_rand( 1000, 99999 );
		if ( ++$n > 10 ) {
			$login = 'investigator-' . wp_generate_password( 10, false, false );
			break;
		}
	}

	$user_id = wp_insert_user(
		array(
			'user_login'   => $login,
			'user_email'   => $email,
			'user_pass'    => wp_generate_password( 32, true, true ), // never used: sign-in is passwordless
			'role'         => get_option( 'default_role', 'subscriber' ),
			'display_name' => 'Investigator',
		)
	);
	if ( is_wp_error( $user_id ) ) {
		return $user_id;
	}

	wp_update_user(
		array(
			'ID'           => $user_id,
			'display_name' => vcf_default_display_name( $user_id ),
			'nickname'     => vcf_default_display_name( $user_id ),
		)
	);
	update_user_meta( $user_id, 'vcf_created_via', 'vcf-accounts' );

	return get_user_by( 'id', $user_id );
}

function vcf_rate_limited( $key, $max, $window ) {
	$tkey  = 'vcf_rl_' . md5( $key );
	$count = (int) get_transient( $tkey );
	if ( $count >= $max ) {
		return true;
	}
	set_transient( $tkey, $count + 1, $window );
	return false;
}

function vcf_get_user_or_error( $user_id ) {
	$user = get_user_by( 'id', (int) $user_id );
	if ( ! $user ) {
		return new WP_Error( 'vcf_no_user', 'Account not found.', array( 'status' => 404 ) );
	}
	return $user;
}

function vcf_clean_ids( $ids ) {
	if ( ! is_array( $ids ) ) {
		return array();
	}
	$out = array();
	foreach ( array_slice( $ids, 0, VCF_MAX_PROGRESS_BATCH ) as $id ) {
		$id = (string) $id;
		if ( '' !== $id && strlen( $id ) <= VCF_MAX_ID_LENGTH && preg_match( '/^[A-Za-z0-9_-]+$/', $id ) ) {
			$out[ $id ] = true;
		}
	}
	return array_keys( $out );
}

function vcf_clean_map_slug( $slug ) {
	$slug = sanitize_key( (string) $slug );
	return ( '' !== $slug && strlen( $slug ) <= 64 ) ? $slug : '';
}

/* ------------------------------------------------------------------------------------------------
 * Routes
 * --------------------------------------------------------------------------------------------- */

add_action(
	'rest_api_init',
	function () {
		$ns   = 'vcf/v1';
		$auth = 'vcf_accounts_authorized';

		register_rest_route( $ns, '/auth/token', array( 'methods' => 'POST', 'callback' => 'vcf_route_issue_token', 'permission_callback' => $auth ) );
		register_rest_route( $ns, '/auth/redeem', array( 'methods' => 'POST', 'callback' => 'vcf_route_redeem_token', 'permission_callback' => $auth ) );
		register_rest_route( $ns, '/auth/oauth-user', array( 'methods' => 'POST', 'callback' => 'vcf_route_oauth_user', 'permission_callback' => $auth ) );
		register_rest_route(
			$ns,
			'/users/(?P<id>\d+)',
			array(
				array( 'methods' => 'GET', 'callback' => 'vcf_route_get_user', 'permission_callback' => $auth ),
				array( 'methods' => 'PATCH', 'callback' => 'vcf_route_update_user', 'permission_callback' => $auth ),
				array( 'methods' => 'DELETE', 'callback' => 'vcf_route_delete_user', 'permission_callback' => $auth ),
			)
		);
		register_rest_route( $ns, '/users/(?P<id>\d+)/export', array( 'methods' => 'GET', 'callback' => 'vcf_route_export_user', 'permission_callback' => $auth ) );
		register_rest_route(
			$ns,
			'/users/(?P<id>\d+)/progress/(?P<map>[a-z0-9_-]+)',
			array(
				array( 'methods' => 'GET', 'callback' => 'vcf_route_get_progress', 'permission_callback' => $auth ),
				array( 'methods' => 'PATCH', 'callback' => 'vcf_route_patch_progress', 'permission_callback' => $auth ),
				array( 'methods' => 'DELETE', 'callback' => 'vcf_route_reset_progress', 'permission_callback' => $auth ),
			)
		);
	}
);

/** POST auth/token { email } → { token } — a one-time sign-in token (the Next.js site emails it). */
function vcf_route_issue_token( WP_REST_Request $request ) {
	global $wpdb;
	$email = strtolower( trim( (string) $request->get_param( 'email' ) ) );
	if ( ! is_email( $email ) || strlen( $email ) > 254 ) {
		return new WP_Error( 'vcf_bad_email', 'Enter a valid email address.', array( 'status' => 400 ) );
	}

	$existing = get_user_by( 'email', $email );
	if ( $existing && ! vcf_is_member_account( $existing ) ) {
		// Staff accounts sign in through wp-admin only. Answer like success so this can't be probed.
		return array( 'token' => null );
	}

	if ( vcf_rate_limited( 'token:' . $email, 3, 15 * MINUTE_IN_SECONDS ) ) {
		return new WP_Error( 'vcf_rate_limited', 'Too many sign-in emails. Try again in a few minutes.', array( 'status' => 429 ) );
	}

	$token = bin2hex( random_bytes( 32 ) );
	$wpdb->insert(
		$wpdb->prefix . 'vcf_login_tokens',
		array(
			'email'      => $email,
			'token_hash' => hash( 'sha256', $token ),
			'expires_at' => gmdate( 'Y-m-d H:i:s', time() + VCF_TOKEN_TTL ),
			'created_at' => vcf_now(),
		)
	);

	return array(
		'token'     => $token,
		'expiresIn' => VCF_TOKEN_TTL,
	);
}

/** POST auth/redeem { token } → { user } — single use; creates the account on first sign-in. */
function vcf_route_redeem_token( WP_REST_Request $request ) {
	global $wpdb;
	$token = (string) $request->get_param( 'token' );
	if ( ! preg_match( '/^[a-f0-9]{64}$/', $token ) ) {
		return new WP_Error( 'vcf_bad_token', 'This sign-in link is invalid or has expired.', array( 'status' => 400 ) );
	}

	$table = $wpdb->prefix . 'vcf_login_tokens';
	$row   = $wpdb->get_row(
		$wpdb->prepare( "SELECT id, email FROM {$table} WHERE token_hash = %s AND used_at IS NULL AND expires_at > %s", hash( 'sha256', $token ), vcf_now() )
	);
	if ( ! $row ) {
		return new WP_Error( 'vcf_bad_token', 'This sign-in link is invalid or has expired.', array( 'status' => 400 ) );
	}

	// Mark used first; the WHERE clause makes this atomic if the link is clicked twice at once.
	$claimed = $wpdb->query( $wpdb->prepare( "UPDATE {$table} SET used_at = %s WHERE id = %d AND used_at IS NULL", vcf_now(), $row->id ) );
	if ( 1 !== (int) $claimed ) {
		return new WP_Error( 'vcf_bad_token', 'This sign-in link has already been used.', array( 'status' => 400 ) );
	}

	$user = vcf_find_or_create_user_by_email( $row->email );
	if ( is_wp_error( $user ) ) {
		return $user;
	}
	if ( ! vcf_is_member_account( $user ) ) {
		return new WP_Error( 'vcf_staff', 'Staff accounts sign in through WordPress.', array( 'status' => 403 ) );
	}

	return array( 'user' => vcf_user_payload( $user ) );
}

/**
 * POST auth/oauth-user { provider, subject, email, emailVerified, name } → { user }
 * Finds the account already linked to this Google/Discord identity, else the account with the same
 * verified email, else creates one.
 */
function vcf_route_oauth_user( WP_REST_Request $request ) {
	$provider = (string) $request->get_param( 'provider' );
	$meta_key = array(
		'google'  => 'vcf_google_sub',
		'discord' => 'vcf_discord_id',
	)[ $provider ] ?? null;
	if ( ! $meta_key ) {
		return new WP_Error( 'vcf_bad_provider', 'Unknown sign-in provider.', array( 'status' => 400 ) );
	}

	$subject  = substr( (string) $request->get_param( 'subject' ), 0, 128 );
	$email    = strtolower( trim( (string) $request->get_param( 'email' ) ) );
	$verified = (bool) $request->get_param( 'emailVerified' );
	if ( '' === $subject ) {
		return new WP_Error( 'vcf_bad_subject', 'Missing account id.', array( 'status' => 400 ) );
	}

	$linked = get_users(
		array(
			'meta_key'   => $meta_key,
			'meta_value' => $subject,
			'number'     => 1,
		)
	);
	$user   = $linked ? $linked[0] : null;

	if ( ! $user ) {
		if ( ! $verified || ! is_email( $email ) ) {
			return new WP_Error( 'vcf_unverified', 'Your ' . ucfirst( $provider ) . ' account needs a verified email address.', array( 'status' => 400 ) );
		}
		$user = vcf_find_or_create_user_by_email( $email );
		if ( is_wp_error( $user ) ) {
			return $user;
		}
	}

	if ( ! vcf_is_member_account( $user ) ) {
		return new WP_Error( 'vcf_staff', 'Staff accounts sign in through WordPress.', array( 'status' => 403 ) );
	}

	update_user_meta( $user->ID, $meta_key, $subject );

	$name = sanitize_text_field( (string) $request->get_param( 'name' ) );
	if ( '' !== $name && vcf_default_display_name( $user->ID ) === $user->display_name && ! get_user_meta( $user->ID, 'vcf_name_set', true ) ) {
		// First sign-in with a provider: offer its name as a starting display name.
		wp_update_user( array( 'ID' => $user->ID, 'display_name' => mb_substr( $name, 0, 40 ) ) );
		$user = get_user_by( 'id', $user->ID );
	}

	return array( 'user' => vcf_user_payload( $user ) );
}

function vcf_route_get_user( WP_REST_Request $request ) {
	$user = vcf_get_user_or_error( $request['id'] );
	return is_wp_error( $user ) ? $user : array( 'user' => vcf_user_payload( $user ) );
}

/** PATCH users/{id} { displayName } */
function vcf_route_update_user( WP_REST_Request $request ) {
	$user = vcf_get_user_or_error( $request['id'] );
	if ( is_wp_error( $user ) ) {
		return $user;
	}
	if ( ! vcf_is_member_account( $user ) ) {
		return new WP_Error( 'vcf_staff', 'Staff accounts are managed in WordPress.', array( 'status' => 403 ) );
	}

	$name = trim( sanitize_text_field( (string) $request->get_param( 'displayName' ) ) );
	$len  = mb_strlen( $name );
	if ( $len < 2 || $len > 32 ) {
		return new WP_Error( 'vcf_bad_name', 'Display names are 2–32 characters.', array( 'status' => 400 ) );
	}

	wp_update_user( array( 'ID' => $user->ID, 'display_name' => $name, 'nickname' => $name ) );
	update_user_meta( $user->ID, 'vcf_name_set', 1 );

	return array( 'user' => vcf_user_payload( get_user_by( 'id', $user->ID ) ) );
}

/** DELETE users/{id} — removes the account and all of its map data. Member accounts only. */
function vcf_route_delete_user( WP_REST_Request $request ) {
	global $wpdb;
	$user = vcf_get_user_or_error( $request['id'] );
	if ( is_wp_error( $user ) ) {
		return $user;
	}
	if ( ! vcf_is_member_account( $user ) ) {
		return new WP_Error( 'vcf_staff', 'Staff accounts can only be removed in WordPress.', array( 'status' => 403 ) );
	}

	require_once ABSPATH . 'wp-admin/includes/user.php';
	$wpdb->delete( $wpdb->prefix . 'vcf_map_progress', array( 'user_id' => $user->ID ) );
	$wpdb->delete( $wpdb->prefix . 'vcf_login_tokens', array( 'email' => $user->user_email ) );
	wp_delete_user( $user->ID );

	return array( 'deleted' => true );
}

/** GET users/{id}/export — everything we store about the account (GDPR/KVKK). */
function vcf_route_export_user( WP_REST_Request $request ) {
	global $wpdb;
	$user = vcf_get_user_or_error( $request['id'] );
	if ( is_wp_error( $user ) ) {
		return $user;
	}

	$rows     = $wpdb->get_results(
		$wpdb->prepare( "SELECT map_slug, location_id, found_at FROM {$wpdb->prefix}vcf_map_progress WHERE user_id = %d ORDER BY map_slug, found_at", $user->ID ),
		ARRAY_A
	);
	$progress = array();
	foreach ( $rows as $r ) {
		$progress[ $r['map_slug'] ][] = array(
			'locationId' => $r['location_id'],
			'foundAt'    => mysql_to_rfc3339( $r['found_at'] ),
		);
	}

	return array(
		'exportedAt' => gmdate( 'c' ),
		'account'    => vcf_user_payload( $user ),
		'mapProgress' => (object) $progress,
	);
}

/** GET users/{id}/progress/{map} → { found: [ids], updatedAt } */
function vcf_route_get_progress( WP_REST_Request $request ) {
	global $wpdb;
	$user = vcf_get_user_or_error( $request['id'] );
	$map  = vcf_clean_map_slug( $request['map'] );
	if ( is_wp_error( $user ) ) {
		return $user;
	}

	$ids = $wpdb->get_col(
		$wpdb->prepare( "SELECT location_id FROM {$wpdb->prefix}vcf_map_progress WHERE user_id = %d AND map_slug = %s", $user->ID, $map )
	);
	return array( 'found' => array_values( $ids ) );
}

/** PATCH users/{id}/progress/{map} { add: [ids], remove: [ids] } → { found: [ids] } */
function vcf_route_patch_progress( WP_REST_Request $request ) {
	global $wpdb;
	$user = vcf_get_user_or_error( $request['id'] );
	$map  = vcf_clean_map_slug( $request['map'] );
	if ( is_wp_error( $user ) ) {
		return $user;
	}
	if ( '' === $map ) {
		return new WP_Error( 'vcf_bad_map', 'Unknown map.', array( 'status' => 400 ) );
	}

	$table  = $wpdb->prefix . 'vcf_map_progress';
	$add    = vcf_clean_ids( $request->get_param( 'add' ) );
	$remove = vcf_clean_ids( $request->get_param( 'remove' ) );
	$now    = vcf_now();

	foreach ( $add as $id ) {
		$wpdb->query(
			$wpdb->prepare( "INSERT IGNORE INTO {$table} (user_id, map_slug, location_id, found_at) VALUES (%d, %s, %s, %s)", $user->ID, $map, $id, $now )
		);
	}
	foreach ( $remove as $id ) {
		$wpdb->delete(
			$table,
			array(
				'user_id'     => $user->ID,
				'map_slug'    => $map,
				'location_id' => $id,
			)
		);
	}

	return vcf_route_get_progress( $request );
}

/** DELETE users/{id}/progress/{map} — "Reset progress". */
function vcf_route_reset_progress( WP_REST_Request $request ) {
	global $wpdb;
	$user = vcf_get_user_or_error( $request['id'] );
	$map  = vcf_clean_map_slug( $request['map'] );
	if ( is_wp_error( $user ) ) {
		return $user;
	}
	$wpdb->delete(
		$wpdb->prefix . 'vcf_map_progress',
		array(
			'user_id'  => $user->ID,
			'map_slug' => $map,
		)
	);
	return array( 'found' => array() );
}
