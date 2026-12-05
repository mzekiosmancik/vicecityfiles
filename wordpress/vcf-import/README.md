# VCF Content Import (WordPress plugin)

Imports our own wiki entries and map pins from CSV or JSON: **Tools → Import Content**, or the REST
route `POST /wp-json/vcf/v1/import/<type>` used by `scripts/import/import-content.mjs`.

It registers nothing. It finds the wiki post types by their WPGraphQL names (vehicle, weapon,
mission, character, location, business, gang, easterEgg) and fills the ACF group `wikifields`
(summary, stats, relatedslugs, image) plus the featured image. Map pins go through VCF Map Tools 1.4+.

New wiki entries are saved as drafts unless "Publish" is ticked. Columns and usage:
`scripts/import/README.md` in the site repo.
