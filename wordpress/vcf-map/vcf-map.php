<?php
/**
 * Plugin Name:       VCF Map Tools
 * Description:       Add-on for the interactive map on vicecityfiles.com. Imports map data into the existing Map Locations / Map Categories (ACF), adds "approximate position" and editor notes, and refreshes the Next.js map cache on save.
 * Version:           1.4.0
 * Requires at least: 6.0
 * Requires PHP:      7.4
 * Author:            Vice City Files
 * License:           GPL-2.0-or-later
 *
 * Works with what the site already has: the map post type (`map-location` or `map_location`) with the ACF group
 * `maplocationfields` (x, y, status, spoiler, map, region, photo, video URL, source credit) and the
 * map category taxonomy (`map-category` or `map_category`) with ACF group `mapcategoryfields` (icon, color, order, section, visible,
 * trackable, info). It does not register either; it needs ACF and WPGraphQL.
 *
 * Optional, in wp-config.php, to refresh the site's map as soon as something is saved:
 *   define( 'VCF_NEXT_URL', 'https://vicecityfiles.com' );
 *   define( 'VCF_REVALIDATION_SECRET', 'same value as REVALIDATION_SECRET in the Next.js env' );
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/** Extra meta this plugin owns: key => [type, label]. */
function vcf_map_extra_fields() {
	return array(
		'vcf_approximate'  => array( 'boolean', 'Approximate position: pin is on its town or district, exact spot not verified yet' ),
		'vcf_region_slug'  => array( 'string', 'Region slug, used when the ACF Region field is empty (e.g. kelly-county)' ),
		'vcf_region_title' => array( 'string', 'Region title (e.g. Kelly County)' ),
		'vcf_wiki'         => array( 'string', 'Wiki file this pin is for, as category/slug (e.g. vehicles/grotti-cheetah). The wiki page then lists this pin under "Where to find it".' ),
		'vcf_photo_ref'    => array( 'string', 'Photo reference for editors. NOT for publishing: capture our own screenshot' ),
		'vcf_capture_tip'  => array( 'string', 'Screenshot to capture' ),
	);
}

/** Normalise a wiki reference to category/slug: accepts that, /wiki/category/slug, or a full URL. */
function vcf_map_wiki_path( $v ) {
	$v = trim( (string) wp_parse_url( trim( $v ), PHP_URL_PATH ), '/' );
	$v = preg_replace( '#^wiki/#', '', $v );
	$parts = array_values( array_filter( array_map( 'sanitize_title', explode( '/', $v ) ) ) );
	return 2 === count( $parts ) ? $parts[0] . '/' . $parts[1] : '';
}

function vcf_map_ready() {
	return function_exists( 'update_field' ) && post_type_exists( vcf_map_pt() ) && taxonomy_exists( vcf_map_tax() );
}

/** The map post type's slug: sites register it as map-location or map_location. */
function vcf_map_pt() {
	return post_type_exists( 'map-location' ) ? 'map-location' : 'map_location';
}

/** The map taxonomy's slug: map-category or map_category. */
function vcf_map_tax() {
	return taxonomy_exists( 'map-category' ) ? 'map-category' : 'map_category';
}

/** Hook both spellings ({pt} = post type, {tax} = taxonomy); only the registered one ever fires. */
function vcf_map_on( $hook, $cb, $priority = 10, $args = 1 ) {
	foreach ( array( array( 'map_location', 'map_category' ), array( 'map-location', 'map-category' ) ) as $names ) {
		add_action( str_replace( array( '{pt}', '{tax}' ), $names, $hook ), $cb, $priority, $args );
	}
}

add_action(
	'admin_notices',
	function () {
		if ( current_user_can( 'manage_options' ) && ! vcf_map_ready() ) {
			echo '<div class="notice notice-warning"><p><strong>VCF Map Tools:</strong> needs ACF plus the map post type (<code>map-location</code> or <code>map_location</code>) and map category taxonomy (<code>map-category</code> or <code>map_category</code>).</p></div>';
		}
	}
);

/* ------------------------------------------------------------------------------------------------
 * Extra fields: meta, edit box, GraphQL (mapExtras)
 * --------------------------------------------------------------------------------------------- */

add_action(
	'init',
	function () {
		foreach ( vcf_map_extra_fields() as $key => $f ) {
			register_post_meta(
				vcf_map_pt(),
				$key,
				array(
					'type'          => 'boolean' === $f[0] ? 'boolean' : 'string',
					'single'        => true,
					'show_in_rest'  => true,
					'auth_callback' => function () {
						return current_user_can( 'edit_posts' );
					},
				)
			);
		}
	},
	20
);

vcf_map_on(
	'add_meta_boxes_{pt}',
	function () {
		add_meta_box(
			'vcf-map-extras',
			'Map extras',
			function ( $post ) {
				wp_nonce_field( 'vcf_map_extras', 'vcf_map_extras_nonce' );
				echo '<p class="description">To place a pin exactly, open <code>/map?edit=1</code> on the site, click the spot, copy x/y into the fields above and untick Approximate.</p>';
				foreach ( vcf_map_extra_fields() as $key => $f ) {
					$v = get_post_meta( $post->ID, $key, true );
					if ( 'boolean' === $f[0] ) {
						printf( '<p><label><input type="checkbox" name="%1$s" value="1" %2$s /> %3$s</label></p>', esc_attr( $key ), checked( (bool) $v, true, false ), esc_html( $f[1] ) );
					} elseif ( 'vcf_photo_ref' === $key && $v ) {
						printf( '<p><strong>%1$s</strong><br/><a href="%2$s" target="_blank" rel="noopener noreferrer">%3$s</a><input type="hidden" name="%4$s" value="%2$s" /></p>', esc_html( $f[1] ), esc_url( $v ), esc_html( $v ), esc_attr( $key ) );
					} else {
						printf( '<p><label for="%1$s"><strong>%2$s</strong></label><br/><input class="widefat" type="text" id="%1$s" name="%1$s" value="%3$s" /></p>', esc_attr( $key ), esc_html( $f[1] ), esc_attr( (string) $v ) );
					}
				}
			},
			vcf_map_pt(),
			'side'
		);
	}
);

vcf_map_on(
	'save_post_{pt}',
	function ( $post_id ) {
		if ( ! isset( $_POST['vcf_map_extras_nonce'] ) || ! wp_verify_nonce( sanitize_key( $_POST['vcf_map_extras_nonce'] ), 'vcf_map_extras' ) ) {
			return;
		}
		if ( ( defined( 'DOING_AUTOSAVE' ) && DOING_AUTOSAVE ) || ! current_user_can( 'edit_post', $post_id ) ) {
			return;
		}
		foreach ( vcf_map_extra_fields() as $key => $f ) {
			if ( 'boolean' === $f[0] ) {
				update_post_meta( $post_id, $key, ! empty( $_POST[ $key ] ) );
			} elseif ( isset( $_POST[ $key ] ) ) {
				$v = trim( wp_unslash( $_POST[ $key ] ) ); // phpcs:ignore WordPress.Security.ValidatedSanitizedInput
				if ( 'vcf_wiki' === $key ) {
					update_post_meta( $post_id, $key, vcf_map_wiki_path( $v ) );
					continue;
				}
				update_post_meta( $post_id, $key, preg_match( '#^https?://#i', $v ) ? esc_url_raw( $v ) : sanitize_text_field( $v ) );
			}
		}
	}
);

add_action(
	'graphql_register_types',
	function () {
		register_graphql_object_type(
			'MapExtras',
			array(
				'description' => 'Fields added by VCF Map Tools.',
				'fields'      => array(
					'approximate' => array( 'type' => 'Boolean' ),
					'regionSlug'  => array( 'type' => 'String' ),
					'regionTitle' => array( 'type' => 'String' ),
					'wiki'        => array(
						'type'        => 'String',
						'description' => 'Wiki entry this pin belongs to, as category/slug.',
					),
				),
			)
		);
		register_graphql_field(
			'MapLocation',
			'mapExtras',
			array(
				'type'    => 'MapExtras',
				'resolve' => function ( $post ) {
					$id = $post->databaseId;
					return array(
						'approximate' => (bool) get_post_meta( $id, 'vcf_approximate', true ),
						'regionSlug'  => get_post_meta( $id, 'vcf_region_slug', true ) ?: null,
						'regionTitle' => get_post_meta( $id, 'vcf_region_title', true ) ?: null,
						'wiki'        => vcf_map_wiki_path( (string) get_post_meta( $id, 'vcf_wiki', true ) ) ?: null,
					);
				},
			)
		);
	}
);

/* ------------------------------------------------------------------------------------------------
 * Category counts: how many the game has, and how many 100% completion asks for
 * --------------------------------------------------------------------------------------------- */

/** Term meta this plugin owns on map categories: key => label. */
function vcf_map_category_counts() {
	return array(
		'vcf_total'  => 'In-game total (how many the game has, not the number of pins)',
		'vcf_needed' => 'Needed for 100% completion (leave empty if all or unknown)',
	);
}

add_action(
	'init',
	function () {
		foreach ( array_keys( vcf_map_category_counts() ) as $key ) {
			register_term_meta(
				vcf_map_tax(),
				$key,
				array(
					'type'          => 'integer',
					'single'        => true,
					'show_in_rest'  => true,
					'auth_callback' => function () {
						return current_user_can( 'manage_categories' );
					},
				)
			);
		}
	},
	20
);

vcf_map_on(
	'{tax}_edit_form_fields',
	function ( $term ) {
		wp_nonce_field( 'vcf_map_counts', 'vcf_map_counts_nonce' );
		foreach ( vcf_map_category_counts() as $key => $label ) {
			$v = get_term_meta( $term->term_id, $key, true );
			printf(
				'<tr class="form-field"><th scope="row"><label for="%1$s">%2$s</label></th><td><input type="number" min="0" id="%1$s" name="%1$s" value="%3$s" /></td></tr>',
				esc_attr( $key ),
				esc_html( $label ),
				'' === $v ? '' : esc_attr( (string) (int) $v )
			);
		}
	}
);

vcf_map_on(
	'edited_{tax}',
	function ( $term_id ) {
		if ( ! isset( $_POST['vcf_map_counts_nonce'] ) || ! wp_verify_nonce( sanitize_key( $_POST['vcf_map_counts_nonce'] ), 'vcf_map_counts' ) || ! current_user_can( 'manage_categories' ) ) {
			return;
		}
		foreach ( array_keys( vcf_map_category_counts() ) as $key ) {
			$v = isset( $_POST[ $key ] ) ? trim( sanitize_text_field( wp_unslash( $_POST[ $key ] ) ) ) : '';
			if ( '' === $v ) {
				delete_term_meta( $term_id, $key );
			} else {
				update_term_meta( $term_id, $key, max( 0, (int) $v ) );
			}
		}
	},
	10
);

add_action(
	'graphql_register_types',
	function () {
		register_graphql_object_type(
			'MapCategoryCounts',
			array(
				'description' => 'In-game totals added by VCF Map Tools.',
				'fields'      => array(
					'total'  => array( 'type' => 'Int' ),
					'needed' => array( 'type' => 'Int' ),
				),
			)
		);
		register_graphql_field(
			'MapCategory',
			'mapCounts',
			array(
				'type'    => 'MapCategoryCounts',
				'resolve' => function ( $term ) {
					$id  = $term->databaseId;
					$get = function ( $key ) use ( $id ) {
						$v = get_term_meta( $id, $key, true );
						return '' === $v ? null : (int) $v;
					};
					return array(
						'total'  => $get( 'vcf_total' ),
						'needed' => $get( 'vcf_needed' ),
					);
				},
			)
		);
	}
);

/* ------------------------------------------------------------------------------------------------
 * Refresh the Next.js map cache
 * --------------------------------------------------------------------------------------------- */

$GLOBALS['vcf_map_importing'] = false;

function vcf_map_revalidate() {
	if ( ! empty( $GLOBALS['vcf_map_importing'] ) || ! defined( 'VCF_NEXT_URL' ) || ! defined( 'VCF_REVALIDATION_SECRET' ) ) {
		return;
	}
	wp_remote_post(
		untrailingslashit( VCF_NEXT_URL ) . '/api/revalidate',
		array(
			'blocking' => false,
			'timeout'  => 3,
			'headers'  => array(
				'Content-Type'          => 'application/json',
				'x-revalidation-secret' => VCF_REVALIDATION_SECRET,
			),
			'body'     => wp_json_encode( array( 'tags' => array( 'map' ) ) ),
		)
	);
}
vcf_map_on(
	'save_post_{pt}',
	function ( $id, $post ) {
		if ( 'auto-draft' !== $post->post_status && ! wp_is_post_revision( $id ) ) {
			vcf_map_revalidate();
		}
	},
	30,
	2
);
add_action(
	'before_delete_post',
	function ( $id ) {
		if ( vcf_map_pt() === get_post_type( $id ) ) {
			vcf_map_revalidate();
		}
	}
);
vcf_map_on( 'created_{tax}', 'vcf_map_revalidate', 30 );
vcf_map_on( 'edited_{tax}', 'vcf_map_revalidate', 30 );
vcf_map_on( 'delete_{tax}', 'vcf_map_revalidate', 30 );

/* ------------------------------------------------------------------------------------------------
 * Import (the JSON made by scripts/map/build-dataset.mjs)
 * --------------------------------------------------------------------------------------------- */

/**
 * ACF fields of the groups attached to a post type or taxonomy, indexed by a normalised name
 * ("videoUrl", "video_url" and "videourl" all become "videourl"), so the importer doesn't depend
 * on how each field was named in the ACF UI.
 */
function vcf_map_acf_fields( array $where ) {
	$out = array();
	foreach ( acf_get_field_groups( $where ) as $group ) {
		foreach ( (array) acf_get_fields( $group ) as $field ) {
			$names = array( $field['name'], $field['graphql_field_name'] ?? '' );
			foreach ( $names as $n ) {
				if ( $n ) {
					$out[ strtolower( str_replace( array( '_', '-' ), '', $n ) ) ] = $field;
				}
			}
		}
	}
	return $out;
}

function vcf_map_set_acf( array $fields, $name, $value, $target ) {
	if ( isset( $fields[ $name ] ) ) {
		update_field( $fields[ $name ]['key'], $value, $target );
	}
}

/**
 * Upsert groups, categories and locations. Locations are matched by slug. New ones are always
 * created. With $update, existing ones are refreshed too, but a position an editor has already
 * fixed (Approximate unticked) is never moved.
 */
function vcf_map_import( array $data, $update = false ) {
	$GLOBALS['vcf_map_importing'] = true;
	$report                       = array(
		'groups'     => 0,
		'categories' => 0,
		'created'    => 0,
		'updated'    => 0,
		'skipped'    => 0,
		'errors'     => array(),
	);
	$cat_fields = vcf_map_acf_fields( array( 'taxonomy' => vcf_map_tax() ) );
	$loc_fields = vcf_map_acf_fields( array( 'post_type' => vcf_map_pt() ) );

	$upsert_term = function ( $slug, $name, $parent = 0 ) {
		$term = get_term_by( 'slug', $slug, vcf_map_tax() );
		if ( $term ) {
			wp_update_term( $term->term_id, vcf_map_tax(), array( 'name' => $name, 'parent' => $parent ) );
			return (int) $term->term_id;
		}
		$res = wp_insert_term( $name, vcf_map_tax(), array( 'slug' => $slug, 'parent' => $parent ) );
		return is_wp_error( $res ) ? $res : (int) $res['term_id'];
	};

	$group_ids = array();
	foreach ( (array) ( $data['groups'] ?? array() ) as $g ) {
		$id = $upsert_term( sanitize_title( $g['id'] ), sanitize_text_field( $g['title'] ) );
		if ( is_wp_error( $id ) ) {
			$report['errors'][] = 'group ' . $g['id'] . ': ' . $id->get_error_message();
			continue;
		}
		vcf_map_set_acf( $cat_fields, 'order', (int) ( $g['order'] ?? 0 ), 'term_' . $id );
		vcf_map_set_acf( $cat_fields, 'section', sanitize_key( $g['section'] ?? 'locations' ), 'term_' . $id );
		$group_ids[ $g['id'] ] = $id;
		$report['groups']++;
	}

	$cat_ids = array();
	foreach ( (array) ( $data['categories'] ?? array() ) as $c ) {
		$id = $upsert_term( sanitize_title( $c['slug'] ?? $c['id'] ), sanitize_text_field( $c['title'] ), $group_ids[ $c['groupId'] ] ?? 0 );
		if ( is_wp_error( $id ) ) {
			$report['errors'][] = 'category ' . $c['id'] . ': ' . $id->get_error_message();
			continue;
		}
		$t = 'term_' . $id;
		vcf_map_set_acf( $cat_fields, 'icon', sanitize_key( $c['icon'] ?? 'pin' ), $t );
		vcf_map_set_acf( $cat_fields, 'color', sanitize_hex_color( $c['color'] ?? '' ) ?: '', $t );
		vcf_map_set_acf( $cat_fields, 'order', (int) ( $c['order'] ?? 0 ), $t );
		vcf_map_set_acf( $cat_fields, 'visible', ! empty( $c['visible'] ), $t );
		vcf_map_set_acf( $cat_fields, 'trackable', ! empty( $c['trackable'] ), $t );
		vcf_map_set_acf( $cat_fields, 'info', sanitize_text_field( $c['info'] ?? '' ), $t );
		foreach ( array( 'total' => 'vcf_total', 'needed' => 'vcf_needed' ) as $field => $key ) {
			if ( isset( $c[ $field ] ) && is_numeric( $c[ $field ] ) ) {
				update_term_meta( $id, $key, max( 0, (int) $c[ $field ] ) );
			}
		}
		$cat_ids[ $c['id'] ] = $id;
		$report['categories']++;
	}

	foreach ( (array) ( $data['locations'] ?? array() ) as $l ) {
		$slug = sanitize_title( $l['slug'] ?? '' );
		$cat  = $cat_ids[ $l['categoryId'] ?? '' ] ?? 0;
		if ( ! $cat && ! empty( $l['categoryId'] ) ) {
			// Not in this file: a category that already exists in WordPress, by slug (VCF Content Import sends these).
			$term = get_term_by( 'slug', sanitize_title( $l['categoryId'] ), vcf_map_tax() );
			$cat  = $term ? (int) $term->term_id : 0;
		}
		if ( ! $slug || ! $cat ) {
			$report['errors'][] = 'location ' . sanitize_text_field( $l['title'] ?? '?' ) . ': missing slug or unknown category';
			continue;
		}
		$existing = get_page_by_path( $slug, OBJECT, vcf_map_pt() );
		if ( $existing && ! $update ) {
			$report['skipped']++;
			continue;
		}

		$postarr = array(
			'post_type'    => vcf_map_pt(),
			'post_status'  => 'publish',
			'post_title'   => sanitize_text_field( $l['title'] ?? $slug ),
			'post_name'    => $slug,
			'post_content' => wp_kses_post( $l['description'] ?? '' ),
		);
		if ( $existing ) {
			$postarr['ID'] = $existing->ID;
		}
		$post_id = wp_insert_post( wp_slash( $postarr ), true );
		if ( is_wp_error( $post_id ) ) {
			$report['errors'][] = 'location ' . $slug . ': ' . $post_id->get_error_message();
			continue;
		}
		wp_set_object_terms( $post_id, array( $cat ), vcf_map_tax() );

		$keep_position = $existing && ! get_post_meta( $post_id, 'vcf_approximate', true );
		if ( ! $keep_position ) {
			vcf_map_set_acf( $loc_fields, 'x', (int) ( $l['x'] ?? 0 ), $post_id );
			vcf_map_set_acf( $loc_fields, 'y', (int) ( $l['y'] ?? 0 ), $post_id );
			update_post_meta( $post_id, 'vcf_approximate', ! empty( $l['approximate'] ) );
		}
		$status = in_array( $l['status'] ?? '', array( 'confirmed', 'likely', 'rumor' ), true ) ? $l['status'] : 'confirmed';
		vcf_map_set_acf( $loc_fields, 'status', $status, $post_id );
		vcf_map_set_acf( $loc_fields, 'spoiler', ! empty( $l['spoiler'] ), $post_id );
		vcf_map_set_acf( $loc_fields, 'map', 'leonida', $post_id );
		vcf_map_set_acf( $loc_fields, 'sourcecredit', sanitize_text_field( $l['credit'] ?? '' ), $post_id );
		if ( ! empty( $l['videoUrl'] ) ) {
			vcf_map_set_acf( $loc_fields, 'videourl', esc_url_raw( $l['videoUrl'] ), $post_id );
		}
		if ( ! empty( $l['photoId'] ) && wp_attachment_is_image( (int) $l['photoId'] ) ) {
			vcf_map_set_acf( $loc_fields, 'photo', (int) $l['photoId'], $post_id );
		}
		update_post_meta( $post_id, 'vcf_region_slug', sanitize_title( $l['region']['slug'] ?? '' ) );
		update_post_meta( $post_id, 'vcf_region_title', sanitize_text_field( $l['region']['title'] ?? '' ) );
		update_post_meta( $post_id, 'vcf_photo_ref', esc_url_raw( $l['editor']['photoRef'] ?? '' ) );
		update_post_meta( $post_id, 'vcf_capture_tip', sanitize_text_field( $l['editor']['captureTip'] ?? '' ) );
		if ( ! empty( $l['wiki'] ) ) {
			update_post_meta( $post_id, 'vcf_wiki', vcf_map_wiki_path( (string) $l['wiki'] ) );
		}
		$report[ $existing ? 'updated' : 'created' ]++;
	}

	$GLOBALS['vcf_map_importing'] = false;
	vcf_map_revalidate();
	return $report;
}

function vcf_map_can_import() {
	return current_user_can( 'edit_others_posts' ) && current_user_can( 'manage_categories' );
}

/* REST: POST /wp-json/vcf/v1/map/import  (Application Password of an editor) */
add_action(
	'rest_api_init',
	function () {
		register_rest_route(
			'vcf/v1',
			'/map/import',
			array(
				'methods'             => 'POST',
				'permission_callback' => 'vcf_map_can_import',
				'callback'            => function ( WP_REST_Request $req ) {
					if ( ! vcf_map_ready() ) {
						return new WP_Error( 'vcf_map_not_ready', 'ACF plus the map post type and map category taxonomy are required.', array( 'status' => 500 ) );
					}
					$data = $req->get_json_params();
					if ( ! is_array( $data ) || empty( $data['locations'] ) ) {
						return new WP_Error( 'vcf_map_bad_data', 'Send the map JSON made by scripts/map/build-dataset.mjs.', array( 'status' => 400 ) );
					}
					return vcf_map_import( $data, (bool) $req->get_param( 'update' ) );
				},
			)
		);
	}
);

/* Tools → Import Map Data */
add_action(
	'admin_menu',
	function () {
		add_management_page(
			'Import Map Data',
			'Import Map Data',
			'edit_others_posts',
			'vcf-map-import',
			function () {
				echo '<div class="wrap"><h1>Import Map Data</h1>';
				if ( 'POST' === ( $_SERVER['REQUEST_METHOD'] ?? '' ) && empty( $_POST ) ) {
					// PHP drops the whole form when the upload is over post_max_size / upload_max_filesize.
					printf(
						'<div class="notice notice-error"><p>The upload was too big for this server and nothing was received (limit: %s). Use the smaller map file, or raise <code>upload_max_filesize</code> and <code>post_max_size</code>.</p></div>',
						esc_html( size_format( wp_max_upload_size() ) )
					);
				} elseif ( isset( $_FILES['vcf_map_file'] ) && UPLOAD_ERR_OK !== $_FILES['vcf_map_file']['error'] && isset( $_POST['vcf_map_import_nonce'] ) ) {
					printf( '<div class="notice notice-error"><p>The upload failed (PHP upload error %d).</p></div>', (int) $_FILES['vcf_map_file']['error'] );
				}
				if ( isset( $_POST['vcf_map_import_nonce'] ) && wp_verify_nonce( sanitize_key( $_POST['vcf_map_import_nonce'] ), 'vcf_map_import' ) ) {
					$file = $_FILES['vcf_map_file']['tmp_name'] ?? ''; // phpcs:ignore WordPress.Security.ValidatedSanitizedInput
					$data = $file && is_uploaded_file( $file ) ? json_decode( (string) file_get_contents( $file ), true ) : null; // phpcs:ignore WordPress.WP.AlternativeFunctions
					if ( ! vcf_map_ready() || ! vcf_map_can_import() ) {
						echo '<div class="notice notice-error"><p>Import needs ACF, the map post type and taxonomy, and permission to manage categories.</p></div>';
					} elseif ( ! is_array( $data ) || empty( $data['locations'] ) ) {
						echo '<div class="notice notice-error"><p>That file isn\'t map data. Upload <code>src/data/map-leonida.json</code> from the site repo.</p></div>';
					} else {
						$r = vcf_map_import( $data, ! empty( $_POST['vcf_map_update'] ) );
						printf(
							'<div class="notice notice-success"><p>%d groups, %d categories. Locations: %d created, %d updated, %d already there (skipped).</p></div>',
							(int) $r['groups'],
							(int) $r['categories'],
							(int) $r['created'],
							(int) $r['updated'],
							(int) $r['skipped']
						);
						foreach ( $r['errors'] as $e ) {
							echo '<div class="notice notice-warning"><p>' . esc_html( $e ) . '</p></div>';
						}
					}
				}
				echo '<p>Upload <code>src/data/map-leonida.json</code> (made by <code>node scripts/map/build-dataset.mjs</code>). New locations are created; existing ones are matched by slug and left alone unless you tick the box below.</p>';
				echo '<form method="post" enctype="multipart/form-data">';
				wp_nonce_field( 'vcf_map_import', 'vcf_map_import_nonce' );
				echo '<p><input type="file" name="vcf_map_file" accept=".json,application/json" required /></p>';
				echo '<p><label><input type="checkbox" name="vcf_map_update" value="1" /> Also update existing locations (positions you have already fixed, with Approximate unticked, are never moved)</label></p>';
				submit_button( 'Import' );
				echo '</form>';
				vcf_map_render_reset();
				echo '</div>';
			}
		);
	}
);

/* ------------------------------------------------------------------------------------------------
 * Delete all map data (Tools → Import Map Data, bottom). Permanent: skips the Trash.
 * Works in time-boxed batches so thousands of pins don't hit the PHP time limit.
 * --------------------------------------------------------------------------------------------- */

/** Delete map locations for up to $seconds, then the categories once no locations are left. */
function vcf_map_delete_all( $seconds = 20 ) {
	$start   = microtime( true );
	$deleted = 0;
	$GLOBALS['vcf_map_importing'] = true; // one revalidate at the end, not one per post
	wp_defer_term_counting( true );
	while ( microtime( true ) - $start < $seconds ) {
		$ids = get_posts(
			array(
				'post_type'      => vcf_map_pt(),
				'post_status'    => array_keys( get_post_stati() ), // 'any' would skip trash and auto-drafts
				'posts_per_page' => 200,
				'fields'         => 'ids',
				'no_found_rows'  => true,
			)
		);
		if ( ! $ids ) {
			break;
		}
		foreach ( $ids as $id ) {
			wp_delete_post( $id, true );
			$deleted++;
		}
	}
	wp_defer_term_counting( false );
	$left  = (int) array_sum( (array) wp_count_posts( vcf_map_pt() ) );
	$terms = 0;
	if ( 0 === $left ) {
		$ids = get_terms(
			array(
				'taxonomy'   => vcf_map_tax(),
				'hide_empty' => false,
				'fields'     => 'ids',
			)
		);
		foreach ( is_array( $ids ) ? $ids : array() as $tid ) {
			if ( true === wp_delete_term( $tid, vcf_map_tax() ) ) {
				$terms++;
			}
		}
	}
	$GLOBALS['vcf_map_importing'] = false;
	vcf_map_revalidate();
	return array(
		'deleted' => $deleted,
		'left'    => $left,
		'terms'   => $terms,
	);
}

function vcf_map_render_reset() {
	if ( ! current_user_can( 'delete_others_posts' ) || ! current_user_can( 'manage_categories' ) || ! vcf_map_ready() ) {
		return;
	}
	if ( isset( $_POST['vcf_map_reset_nonce'] ) && wp_verify_nonce( sanitize_key( $_POST['vcf_map_reset_nonce'] ), 'vcf_map_reset' ) ) {
		if ( empty( $_POST['vcf_map_reset_confirm'] ) ) {
			echo '<div class="notice notice-error"><p>Tick the box to confirm the delete.</p></div>';
		} else {
			$r = vcf_map_delete_all();
			if ( $r['left'] > 0 ) {
				printf( '<div class="notice notice-warning"><p>Deleted %d locations. %d left: click <strong>Delete all map data</strong> again to continue.</p></div>', (int) $r['deleted'], (int) $r['left'] );
			} else {
				printf( '<div class="notice notice-success"><p>Done. Deleted %d locations and %d categories. The map is empty until you import again.</p></div>', (int) $r['deleted'], (int) $r['terms'] );
			}
		}
	}
	$count = (int) array_sum( (array) wp_count_posts( vcf_map_pt() ) );
	$cats  = (int) wp_count_terms( array( 'taxonomy' => vcf_map_tax(), 'hide_empty' => false ) );
	echo '<hr style="margin:2em 0" /><h2>Delete all map data</h2>';
	printf( '<p>Permanently deletes every Map Location (%d now, including drafts and trash) and then every Map Category (%d now). This skips the Trash and can\'t be undone. Large sets are deleted in batches: click again if it says some are left.</p>', (int) $count, (int) $cats );
	echo '<form method="post">';
	wp_nonce_field( 'vcf_map_reset', 'vcf_map_reset_nonce' );
	echo '<p><label><input type="checkbox" name="vcf_map_reset_confirm" value="1" /> I understand this permanently deletes all map locations and categories</label></p>';
	submit_button( 'Delete all map data', 'delete' );
	echo '</form>';
}
