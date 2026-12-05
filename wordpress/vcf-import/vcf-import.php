<?php
/**
 * Plugin Name:       VCF Content Import
 * Description:       Import your own wiki entries (vehicles, weapons, missions, characters, locations, businesses, gangs, easter eggs) and map pins into WordPress from CSV or JSON. Tools → Import Content, or the REST route used by scripts/import/import-content.mjs.
 * Version:           1.0.0
 * Requires at least: 6.0
 * Requires PHP:      7.4
 * Author:            Vice City Files
 * License:           GPL-2.0-or-later
 *
 * Works with the content types the site already has (it registers nothing):
 *   - the wiki post types exposed to WPGraphQL as vehicle, weapon, mission, character, location,
 *     business, gang and easterEgg, with the ACF group `wikifields` (summary, stats, relatedslugs, image);
 *   - map pins through VCF Map Tools (vcf_map_import), which must be active for the "Map pins" type.
 *
 * This is for content the site owns: our own writing, screenshots and in-game positions, or material
 * we have a licence for. Images are never fetched from sites whose content we may not reuse.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/** Import types: key => [label, WPGraphQL single name or null for map pins]. Keys match the site's wiki URLs. */
function vcf_import_types() {
	return array(
		'vehicles'    => array( 'Vehicles', 'vehicle' ),
		'weapons'     => array( 'Weapons', 'weapon' ),
		'missions'    => array( 'Missions', 'mission' ),
		'characters'  => array( 'Characters', 'character' ),
		'locations'   => array( 'Locations', 'location' ),
		'businesses'  => array( 'Businesses', 'business' ),
		'gangs'       => array( 'Gangs', 'gang' ),
		'easter-eggs' => array( 'Easter Eggs', 'easterEgg' ),
		'map-pins'    => array( 'Map pins', null ),
	);
}

/** Hosts whose content we don't have rights to; image URLs pointing there are refused. */
function vcf_import_blocked_hosts() {
	return apply_filters( 'vcf_import_blocked_hosts', array( 'mapgenie.io', 'gtabase.com' ) );
}

function vcf_import_host_blocked( $url ) {
	$host = strtolower( (string) wp_parse_url( $url, PHP_URL_HOST ) );
	foreach ( vcf_import_blocked_hosts() as $blocked ) {
		if ( $host === $blocked || substr( $host, -strlen( '.' . $blocked ) ) === '.' . $blocked ) {
			return true;
		}
	}
	return false;
}

/** The post type behind a WPGraphQL single name (e.g. "vehicle"), whatever its registered slug is. */
function vcf_import_post_type( $graphql_single ) {
	foreach ( get_post_types( array(), 'objects' ) as $pt ) {
		if ( ! empty( $pt->graphql_single_name ) && 0 === strcasecmp( $pt->graphql_single_name, $graphql_single ) ) {
			return $pt->name;
		}
	}
	$snake = strtolower( preg_replace( '/([a-z])([A-Z])/', '$1_$2', $graphql_single ) );
	foreach ( array( $snake, str_replace( '_', '-', $snake ) ) as $guess ) {
		if ( post_type_exists( $guess ) ) {
			return $guess;
		}
	}
	return '';
}

/** ACF fields of a post type, keyed by lowercase name without _ or - (so "related_slugs" = "relatedslugs"). */
function vcf_import_acf_fields( $post_type ) {
	$out = array();
	if ( ! function_exists( 'acf_get_field_groups' ) ) {
		return $out;
	}
	foreach ( acf_get_field_groups( array( 'post_type' => $post_type ) ) as $group ) {
		foreach ( (array) acf_get_fields( $group ) as $field ) {
			foreach ( array( $field['name'], $field['graphql_field_name'] ?? '' ) as $n ) {
				if ( $n ) {
					$out[ strtolower( str_replace( array( '_', '-' ), '', $n ) ) ] = $field;
				}
			}
		}
	}
	return $out;
}

/* ------------------------------------------------------------------------------------------------
 * Reading files
 * --------------------------------------------------------------------------------------------- */

/** Rows from a CSV or JSON file. JSON may be an array of rows or { "entries": [...] }. */
function vcf_import_read_file( $path, $name ) {
	$ext = strtolower( pathinfo( $name, PATHINFO_EXTENSION ) );
	if ( 'json' === $ext ) {
		$data = json_decode( (string) file_get_contents( $path ), true ); // phpcs:ignore WordPress.WP.AlternativeFunctions
		if ( isset( $data['entries'] ) && is_array( $data['entries'] ) ) {
			$data = $data['entries'];
		}
		return is_array( $data ) && array_values( $data ) === $data ? $data : new WP_Error( 'vcf_import_json', 'The JSON must be a list of entries, or an object with an "entries" list.' );
	}
	if ( 'csv' !== $ext ) {
		return new WP_Error( 'vcf_import_ext', 'Upload a .csv or .json file.' );
	}
	$fh = fopen( $path, 'r' ); // phpcs:ignore WordPress.WP.AlternativeFunctions
	if ( ! $fh ) {
		return new WP_Error( 'vcf_import_read', 'Could not read the file.' );
	}
	$header = fgetcsv( $fh, 0, ',', '"', '\\' );
	if ( ! $header ) {
		fclose( $fh ); // phpcs:ignore WordPress.WP.AlternativeFunctions
		return new WP_Error( 'vcf_import_empty', 'The CSV is empty.' );
	}
	$header[0] = preg_replace( '/^\xEF\xBB\xBF/', '', $header[0] ); // Excel's byte-order mark
	$header    = array_map( 'trim', $header );
	$rows      = array();
	while ( ( $line = fgetcsv( $fh, 0, ',', '"', '\\' ) ) !== false ) { // phpcs:ignore WordPress.CodeAnalysis.AssignmentInCondition
		if ( array( null ) === $line || '' === trim( implode( '', $line ) ) ) {
			continue;
		}
		$row = array();
		foreach ( $header as $i => $col ) {
			if ( '' !== $col ) {
				$row[ $col ] = isset( $line[ $i ] ) ? $line[ $i ] : '';
			}
		}
		$rows[] = $row;
	}
	fclose( $fh ); // phpcs:ignore WordPress.WP.AlternativeFunctions
	return $rows;
}

/** Lowercase keys (except the label part of "stat:Label"), trimmed string values. */
function vcf_import_normalize( array $row ) {
	$out = array();
	foreach ( $row as $k => $v ) {
		$k = trim( (string) $k );
		if ( 0 === stripos( $k, 'stat:' ) ) {
			$key = 'stat:' . trim( substr( $k, 5 ) );
		} else {
			$key = strtolower( str_replace( array( ' ', '-' ), '_', $k ) );
		}
		$out[ $key ] = is_string( $v ) ? trim( $v ) : $v;
	}
	return $out;
}

function vcf_import_bool( $v ) {
	return in_array( strtolower( trim( (string) $v ) ), array( '1', 'true', 'yes', 'y', 'x' ), true ) || true === $v;
}

/* ------------------------------------------------------------------------------------------------
 * Images
 * --------------------------------------------------------------------------------------------- */

/**
 * Attachment ID for a row: image_id (already in the Media Library, e.g. uploaded by the CLI) or
 * image_url (downloaded into the Media Library). Returns 0 when the row has no image.
 */
function vcf_import_image( array $row, $parent_id, array &$errors, $label ) {
	if ( ! empty( $row['image_id'] ) && wp_attachment_is_image( (int) $row['image_id'] ) ) {
		$id = (int) $row['image_id'];
	} elseif ( ! empty( $row['image_url'] ) ) {
		$url = esc_url_raw( $row['image_url'] );
		if ( ! $url || ! wp_http_validate_url( $url ) ) {
			$errors[] = $label . ': image_url is not a valid URL';
			return 0;
		}
		if ( vcf_import_host_blocked( $url ) ) {
			$errors[] = $label . ': image not imported, ' . wp_parse_url( $url, PHP_URL_HOST ) . ' is not a source we can reuse images from. Use your own screenshot.';
			return 0;
		}
		require_once ABSPATH . 'wp-admin/includes/media.php';
		require_once ABSPATH . 'wp-admin/includes/file.php';
		require_once ABSPATH . 'wp-admin/includes/image.php';
		$id = media_sideload_image( $url, $parent_id, null, 'id' );
		if ( is_wp_error( $id ) ) {
			$errors[] = $label . ': image download failed (' . $id->get_error_message() . ')';
			return 0;
		}
	} else {
		return 0;
	}
	if ( ! empty( $row['image_alt'] ) ) {
		update_post_meta( $id, '_wp_attachment_image_alt', sanitize_text_field( $row['image_alt'] ) );
	}
	if ( ! empty( $row['image_credit'] ) ) {
		update_post_meta( $id, 'vcf_image_credit', sanitize_text_field( $row['image_credit'] ) );
	}
	return (int) $id;
}

/* ------------------------------------------------------------------------------------------------
 * Wiki entries
 * --------------------------------------------------------------------------------------------- */

/** Stats as "Label: Value" lines (what the site reads), from a stats cell/object plus stat:Label columns. */
function vcf_import_stats( array $row ) {
	$lines = array();
	$stats = $row['stats'] ?? '';
	if ( is_array( $stats ) ) {
		foreach ( $stats as $k => $v ) {
			if ( is_array( $v ) && isset( $v['label'] ) ) {
				$lines[] = $v['label'] . ': ' . ( $v['value'] ?? '' );
			} elseif ( ! is_int( $k ) ) {
				$lines[] = $k . ': ' . $v;
			}
		}
	} elseif ( '' !== trim( (string) $stats ) ) {
		// In a CSV cell, separate stats with "|" or new lines: "Class: Super | Seats: 2".
		foreach ( preg_split( '/\r?\n|\s\|\s/', (string) $stats ) as $line ) {
			if ( strpos( $line, ':' ) !== false ) {
				$lines[] = trim( $line );
			}
		}
	}
	foreach ( $row as $k => $v ) {
		if ( 0 === strpos( $k, 'stat:' ) && '' !== trim( (string) $v ) ) {
			$lines[] = substr( $k, 5 ) . ': ' . trim( (string) $v );
		}
	}
	$lines = array_map(
		function ( $l ) {
			return sanitize_text_field( str_replace( array( "\r", "\n" ), ' ', $l ) );
		},
		$lines
	);
	return implode( "\n", array_unique( $lines ) );
}

/** Body text: HTML is kept (sanitised); plain text gets paragraphs. */
function vcf_import_content( $text ) {
	$text = (string) $text;
	if ( '' === trim( $text ) ) {
		return '';
	}
	return wp_kses_post( wp_strip_all_tags( $text ) === $text ? wpautop( $text ) : $text );
}

/**
 * Create or update wiki entries of one type. Matched by slug. Options:
 *   update  - also overwrite existing entries (default: leave them alone)
 *   publish - publish new entries (default: save as drafts to review)
 */
function vcf_import_wiki( $type, array $rows, array $opts = array() ) {
	$types = vcf_import_types();
	$pt    = vcf_import_post_type( $types[ $type ][1] );
	if ( ! $pt ) {
		return new WP_Error( 'vcf_import_type', 'No post type is exposed to GraphQL as "' . $types[ $type ][1] . '".', array( 'status' => 500 ) );
	}
	$fields = vcf_import_acf_fields( $pt );
	$report = array(
		'created' => 0,
		'updated' => 0,
		'skipped' => 0,
		'errors'  => array(),
	);

	foreach ( $rows as $i => $raw ) {
		$row   = vcf_import_normalize( (array) $raw );
		$title = sanitize_text_field( $row['title'] ?? '' );
		$label = 'row ' . ( $i + 1 ) . ( $title ? ' (' . $title . ')' : '' );
		if ( ! $title ) {
			$report['errors'][] = $label . ': title is required';
			continue;
		}
		$slug     = sanitize_title( ! empty( $row['slug'] ) ? $row['slug'] : $title );
		$existing = get_page_by_path( $slug, OBJECT, $pt );
		if ( $existing && empty( $opts['update'] ) ) {
			$report['skipped']++;
			continue;
		}

		$postarr = array(
			'post_type'    => $pt,
			'post_title'   => $title,
			'post_name'    => $slug,
		);
		// On update, an empty cell leaves the existing text alone.
		if ( ! $existing || '' !== trim( (string) ( $row['content'] ?? '' ) ) ) {
			$postarr['post_content'] = vcf_import_content( $row['content'] ?? '' );
		}
		if ( ! empty( $row['excerpt'] ) ) {
			$postarr['post_excerpt'] = sanitize_textarea_field( $row['excerpt'] );
		}
		if ( $existing ) {
			$postarr['ID'] = $existing->ID;
		} else {
			$postarr['post_status'] = ! empty( $opts['publish'] ) ? 'publish' : 'draft';
		}
		$post_id = wp_insert_post( wp_slash( $postarr ), true );
		if ( is_wp_error( $post_id ) ) {
			$report['errors'][] = $label . ': ' . $post_id->get_error_message();
			continue;
		}

		if ( isset( $fields['summary'] ) && ! empty( $row['summary'] ) ) {
			update_field( $fields['summary']['key'], sanitize_textarea_field( $row['summary'] ), $post_id );
		}
		$stats = vcf_import_stats( $row );
		if ( isset( $fields['stats'] ) && '' !== $stats ) {
			update_field( $fields['stats']['key'], $stats, $post_id );
		}
		$related = $row['related'] ?? ( $row['related_slugs'] ?? ( $row['relatedslugs'] ?? '' ) );
		if ( isset( $fields['relatedslugs'] ) && ! empty( $related ) ) {
			$list = is_array( $related ) ? $related : explode( ',', (string) $related );
			update_field( $fields['relatedslugs']['key'], implode( ', ', array_filter( array_map( 'sanitize_title', $list ) ) ), $post_id );
		}
		if ( ! empty( $row['credit'] ) ) {
			update_post_meta( $post_id, 'vcf_source_credit', sanitize_text_field( $row['credit'] ) );
		}

		$image = vcf_import_image( $row, $post_id, $report['errors'], $label );
		if ( $image ) {
			set_post_thumbnail( $post_id, $image );
			if ( isset( $fields['image'] ) ) {
				update_field( $fields['image']['key'], $image, $post_id );
			}
		}
		$report[ $existing ? 'updated' : 'created' ]++;
	}

	vcf_import_revalidate( array( 'wiki', 'wiki:' . $type ) );
	return $report;
}

/* ------------------------------------------------------------------------------------------------
 * Map pins (through VCF Map Tools)
 * --------------------------------------------------------------------------------------------- */

/**
 * Turn pin rows into VCF Map Tools' import format and run it. Each row names an existing map
 * category by slug; x/y are pixels on the site's map art.
 */
function vcf_import_pins( array $rows, array $opts = array() ) {
	if ( ! function_exists( 'vcf_map_import' ) || ! function_exists( 'vcf_map_ready' ) || ! vcf_map_ready() ) {
		return new WP_Error( 'vcf_import_map', 'Map pins need the VCF Map Tools plugin (1.4 or later), ACF and the map post type.', array( 'status' => 500 ) );
	}
	$locations = array();
	$errors    = array();
	foreach ( $rows as $i => $raw ) {
		$row   = vcf_import_normalize( (array) $raw );
		$title = sanitize_text_field( $row['title'] ?? '' );
		$label = 'row ' . ( $i + 1 ) . ( $title ? ' (' . $title . ')' : '' );
		if ( ! $title || ! isset( $row['x'], $row['y'] ) || ! is_numeric( $row['x'] ) || ! is_numeric( $row['y'] ) || empty( $row['category'] ) ) {
			$errors[] = $label . ': title, category, x and y are required (x and y are numbers)';
			continue;
		}
		$category = sanitize_title( $row['category'] );
		if ( ! get_term_by( 'slug', $category, vcf_map_tax() ) ) {
			$errors[] = $label . ': map category "' . $category . '" does not exist. Create it under Map Locations → Map Categories first.';
			continue;
		}
		$loc = array(
			'slug'        => sanitize_title( ! empty( $row['slug'] ) ? $row['slug'] : $title ),
			'title'       => $title,
			'categoryId'  => $category,
			'x'           => (int) round( (float) $row['x'] ),
			'y'           => (int) round( (float) $row['y'] ),
			'status'      => $row['status'] ?? 'confirmed',
			'spoiler'     => vcf_import_bool( $row['spoiler'] ?? '' ),
			'approximate' => vcf_import_bool( $row['approximate'] ?? '' ),
			'description' => $row['description'] ?? '',
			'credit'      => $row['credit'] ?? ( $row['source_credit'] ?? '' ),
			'videoUrl'    => $row['video_url'] ?? '',
			'wiki'        => $row['wiki'] ?? '',
		);
		if ( ! empty( $row['region'] ) ) {
			$loc['region'] = array(
				'slug'  => sanitize_title( $row['region'] ),
				'title' => sanitize_text_field( ! empty( $row['region_title'] ) ? $row['region_title'] : ucwords( str_replace( '-', ' ', $row['region'] ) ) ),
			);
		}
		$photo = vcf_import_image( $row, 0, $errors, $label );
		if ( $photo ) {
			$loc['photoId'] = $photo;
		}
		$locations[] = $loc;
	}
	$report           = vcf_map_import( array( 'locations' => $locations ), ! empty( $opts['update'] ) );
	$report['errors'] = array_merge( $errors, $report['errors'] );
	return $report;
}

/* ------------------------------------------------------------------------------------------------
 * Shared
 * --------------------------------------------------------------------------------------------- */

function vcf_import_run( $type, array $rows, array $opts ) {
	if ( function_exists( 'set_time_limit' ) ) {
		@set_time_limit( 300 ); // phpcs:ignore WordPress.PHP.NoSilencedErrors
	}
	return 'map-pins' === $type ? vcf_import_pins( $rows, $opts ) : vcf_import_wiki( $type, $rows, $opts );
}

function vcf_import_revalidate( array $tags ) {
	if ( ! defined( 'VCF_NEXT_URL' ) || ! defined( 'VCF_REVALIDATION_SECRET' ) ) {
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
			'body'     => wp_json_encode( array( 'tags' => $tags ) ),
		)
	);
}

function vcf_import_can() {
	return current_user_can( 'edit_others_posts' ) && current_user_can( 'upload_files' ) && current_user_can( 'publish_posts' );
}

/* REST: POST /wp-json/vcf/v1/import/<type>  body { entries: [...], update?: bool, publish?: bool } */
add_action(
	'rest_api_init',
	function () {
		register_rest_route(
			'vcf/v1',
			'/import/(?P<type>[a-z-]+)',
			array(
				'methods'             => 'POST',
				'permission_callback' => 'vcf_import_can',
				'callback'            => function ( WP_REST_Request $req ) {
					$type = $req['type'];
					if ( ! isset( vcf_import_types()[ $type ] ) ) {
						return new WP_Error( 'vcf_import_type', 'Unknown type. Use one of: ' . implode( ', ', array_keys( vcf_import_types() ) ), array( 'status' => 404 ) );
					}
					$body = $req->get_json_params();
					if ( ! is_array( $body ) || empty( $body['entries'] ) || ! is_array( $body['entries'] ) ) {
						return new WP_Error( 'vcf_import_bad', 'Send { "entries": [...] }.', array( 'status' => 400 ) );
					}
					return vcf_import_run(
						$type,
						$body['entries'],
						array(
							'update'  => ! empty( $body['update'] ),
							'publish' => ! empty( $body['publish'] ),
						)
					);
				},
			)
		);
	}
);

/* Tools → Import Content */
function vcf_import_columns_help() {
	return array(
		'wiki'     => 'title (required), slug, summary, content (plain text or HTML), excerpt, stats ("Class: Super | Seats: 2"), stat:Label columns (e.g. stat:Manufacturer), related (comma-separated slugs), image_url or image_id, image_alt, image_credit, credit',
		'map-pins' => 'title, category (an existing map category slug), x, y (pixels on the site\'s map art) are required; slug, status (confirmed / likely / rumor), approximate, spoiler, region, region_title, description, credit, video_url, wiki (category/slug), image_url or image_id, image_alt',
	);
}

add_action(
	'admin_menu',
	function () {
		add_management_page(
			'Import Content',
			'Import Content',
			'edit_others_posts',
			'vcf-import',
			'vcf_import_render_page'
		);
	}
);

function vcf_import_render_page() {
	$types = vcf_import_types();
	echo '<div class="wrap"><h1>Import Content</h1>';

	if ( 'POST' === ( $_SERVER['REQUEST_METHOD'] ?? '' ) && empty( $_POST ) ) {
		printf( '<div class="notice notice-error"><p>The upload was too big for this server (limit: %s). Split the file, or use <code>scripts/import/import-content.mjs</code>.</p></div>', esc_html( size_format( wp_max_upload_size() ) ) );
	}

	if ( isset( $_POST['vcf_import_nonce'] ) && wp_verify_nonce( sanitize_key( $_POST['vcf_import_nonce'] ), 'vcf_import' ) ) {
		$type = sanitize_key( wp_unslash( $_POST['vcf_import_type'] ?? '' ) );
		$type = isset( $types[ $type ] ) ? $type : '';
		$file = $_FILES['vcf_import_file'] ?? null; // phpcs:ignore WordPress.Security.ValidatedSanitizedInput
		if ( ! vcf_import_can() ) {
			echo '<div class="notice notice-error"><p>You need permission to edit others\' posts, publish and upload files.</p></div>';
		} elseif ( ! $type ) {
			echo '<div class="notice notice-error"><p>Choose what you are importing.</p></div>';
		} elseif ( empty( $_POST['vcf_import_own'] ) ) {
			echo '<div class="notice notice-error"><p>Confirm that the file is your own content or content you have a licence for.</p></div>';
		} elseif ( ! $file || UPLOAD_ERR_OK !== $file['error'] || ! is_uploaded_file( $file['tmp_name'] ) ) {
			echo '<div class="notice notice-error"><p>The upload failed. Choose a .csv or .json file.</p></div>';
		} else {
			$rows = vcf_import_read_file( $file['tmp_name'], sanitize_file_name( $file['name'] ) );
			$r    = is_wp_error( $rows ) ? $rows : vcf_import_run(
				$type,
				$rows,
				array(
					'update'  => ! empty( $_POST['vcf_import_update'] ),
					'publish' => ! empty( $_POST['vcf_import_publish'] ),
				)
			);
			if ( is_wp_error( $r ) ) {
				echo '<div class="notice notice-error"><p>' . esc_html( $r->get_error_message() ) . '</p></div>';
			} else {
				printf(
					'<div class="notice notice-success"><p>%s: %d created, %d updated, %d already there (skipped), %d problems.</p></div>',
					esc_html( $types[ $type ][0] ),
					(int) $r['created'],
					(int) $r['updated'],
					(int) $r['skipped'],
					count( $r['errors'] )
				);
				foreach ( array_slice( $r['errors'], 0, 50 ) as $e ) {
					echo '<div class="notice notice-warning"><p>' . esc_html( $e ) . '</p></div>';
				}
			}
		}
	}

	$help = vcf_import_columns_help();
	echo '<p>Import your own wiki entries or map pins from a <strong>CSV</strong> (first row = column names) or <strong>JSON</strong> (a list of entries). Entries are matched by slug: existing ones are skipped unless you tick <em>Update existing</em>.</p>';
	echo '<p>For large files or photos on your computer, use <code>node scripts/import/import-content.mjs</code> from the site repo instead: it uploads local photos and sends the rows in batches.</p>';
	echo '<form method="post" enctype="multipart/form-data">';
	wp_nonce_field( 'vcf_import', 'vcf_import_nonce' );
	echo '<table class="form-table" role="presentation"><tbody>';
	echo '<tr><th scope="row"><label for="vcf_import_type">What</label></th><td><select name="vcf_import_type" id="vcf_import_type" required><option value="">Choose…</option>';
	foreach ( $types as $key => $t ) {
		$ok = null === $t[1] ? function_exists( 'vcf_map_import' ) : (bool) vcf_import_post_type( $t[1] );
		printf( '<option value="%s"%s>%s%s</option>', esc_attr( $key ), $ok ? '' : ' disabled', esc_html( $t[0] ), $ok ? '' : ' (not set up on this site)' );
	}
	echo '</select></td></tr>';
	echo '<tr><th scope="row"><label for="vcf_import_file">File</label></th><td><input type="file" name="vcf_import_file" id="vcf_import_file" accept=".csv,.json,text/csv,application/json" required /></td></tr>';
	echo '<tr><th scope="row">Options</th><td>';
	echo '<p><label><input type="checkbox" name="vcf_import_update" value="1" /> Update existing entries (matched by slug). Map pins whose position you fixed (Approximate unticked) are never moved.</label></p>';
	echo '<p><label><input type="checkbox" name="vcf_import_publish" value="1" /> Publish new wiki entries right away (otherwise they are saved as drafts for you to review). Map pins are always published.</label></p>';
	echo '<p><label><input type="checkbox" name="vcf_import_own" value="1" required /> This file is our own writing, screenshots and positions, or content we have a licence to publish. It is not copied from another site.</label></p>';
	echo '</td></tr></tbody></table>';
	submit_button( 'Import' );
	echo '</form>';
	echo '<h2>Columns</h2>';
	echo '<p><strong>Wiki entries:</strong> ' . esc_html( $help['wiki'] ) . '</p>';
	echo '<p><strong>Map pins:</strong> ' . esc_html( $help['map-pins'] ) . '</p>';
	echo '<p>Templates: <code>scripts/import/templates/</code> in the site repo.</p>';
	echo '</div>';
}
