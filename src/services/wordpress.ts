import "server-only";
import { fetchGraphQL } from "@/graphql/client";
import {
  GET_ARTICLES,
  GET_ARTICLE_BY_SLUG,
  GET_ALL_ARTICLE_SLUGS,
  GET_GALERY_ITEMS,
  GET_MAP_IMAGE,
  GET_MAP_CATEGORIES,
  GET_MAP_CATEGORIES_NO_COUNTS,
  GET_MAP_LOCATIONS,
  GET_MAP_LOCATIONS_NO_EXTRAS,
  GET_MAP_LOCATIONS_NO_WIKI,
  wikiEntriesQuery,
  wikiEntryBySlugQuery,
} from "@/graphql/queries";
//import { MOCK_ARTICLES, MOCK_WIKI } from "@/lib/mock-data";
import { readingTime } from "@/lib/utils";
import { htmlToText } from "@/lib/html";
import type { Article, ImageAsset, MediaItem, MediaKind, WikiCategorySlug, WikiEntry } from "@/types";
import { parseMediaKind, parseYouTubeId, youtubeThumbnail } from "@/lib/media";
import { RUMOR_LEVELS, type RumorLevel } from "@/lib/constants";
import type { MapCategory, MapDataset, MapGroup, MapLocation, MapSection, MapStatus } from "@/lib/map-data";
import { LEONIDA_MAP } from "@/data/map-leonida";

/* ── WPGraphQL response shapes ──────────────────────── */

interface WpImage {
  sourceUrl: string;
  altText: string;
  mediaDetails?: { width: number; height: number };
}

interface WpPost {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  content: string;
  date: string;
  modified: string;
  categories?: { nodes: { name: string }[] };
  tags?: { nodes: { name: string }[] };
  author?: { node: { name: string; slug: string; avatar?: { url: string } } };
  featuredImage?: { node: WpImage };
  articlefields?: { rumorlevel?: string | string[]; featured?: boolean };
}

interface WpWikiNode {
  id: string;
  slug: string;
  title: string;
  modified: string;
  content: string;
  featuredImage?: { node: WpImage };
  wikifields?: {
    summary?: string;
    stats?: string;
    relatedslugs?: string;
    image?: { node: WpImage };
  };
}

/* ── Mappers ────────────────────────────────────────── */

const stripHtml = htmlToText;

function mapPost(post: WpPost): Article {
  const content = stripHtml(post.content ?? "");
  return {
    id: post.id,
    slug: post.slug,
    title: stripHtml(post.title),
    excerpt: stripHtml(post.excerpt ?? ""),
    content,
    category: post.categories?.nodes[0]?.name ?? "News",
    tags: post.tags?.nodes.map((t) => t.name) ?? [],
    author: {
      name: post.author?.node.name ?? "Vice City Files",
      slug: post.author?.node.slug ?? "staff",
      avatar: post.author?.node.avatar?.url,
    },
    publishedAt: post.date,
    updatedAt: post.modified,
    featuredImage: post.featuredImage
      ? {
          url: post.featuredImage.node.sourceUrl,
          alt: post.featuredImage.node.altText || stripHtml(post.title),
          width: post.featuredImage.node.mediaDetails?.width,
          height: post.featuredImage.node.mediaDetails?.height,
        }
      : { url: "", alt: stripHtml(post.title), placeholder: "purple" },
    readTime: readingTime(content),
    rumorLevel: normalizeRumorLevel(post.articlefields?.rumorlevel),
    featured: post.articlefields?.featured ?? false,
  };
}

function normalizeRumorLevel(raw?: string | string[]): RumorLevel | undefined {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (!value) return undefined;
  const key = value.toLowerCase() as RumorLevel;
  return key in RUMOR_LEVELS ? key : undefined;
}

const WIKI_GRAPHQL_NAMES: Record<WikiCategorySlug, { singular: string; plural: string }> = {
  characters: { singular: "character", plural: "characters" },
  vehicles: { singular: "vehicle", plural: "vehicles" },
  locations: { singular: "location", plural: "locations" },
  weapons: { singular: "weapon", plural: "weapons" },
  missions: { singular: "mission", plural: "missions" },
  businesses: { singular: "business", plural: "businesses" },
  gangs: { singular: "gang", plural: "gangs" },
  "easter-eggs": { singular: "easterEgg", plural: "easterEggs" },
};

function mapWikiNode(node: WpWikiNode, category: WikiCategorySlug): WikiEntry {
  return {
    id: node.id,
    slug: node.slug,
    category,
    title: stripHtml(node.title),
    summary: stripHtml(node.wikifields?.summary),
    content: stripHtml(node.content ?? ""),
    heroImage: node.featuredImage
      ? { url: node.featuredImage.node.sourceUrl, alt: node.featuredImage.node.altText || stripHtml(node.title) }
      : { url: "", alt: stripHtml(node.title), placeholder: "purple" },
    gallery: node.wikifields?.image
      ? [{ url: node.wikifields.image.node.sourceUrl, alt: node.wikifields.image.node.altText || stripHtml(node.title) }]
      : [],
    stats: safeParseStats(node.wikifields?.stats),
    tags: [],
    relatedSlugs: node.wikifields?.relatedslugs?.split(",").map((s: string) => s.trim()) ?? [],
    updatedAt: node.modified,
  };
}

/**
 * Stats come from a free-text ACF field. Editors write them as "Key: Value" lines
 * (e.g. "Region: Vice City\nTagline: Everything in Excess"); a JSON array of
 * { label, value } is also accepted.
 */
function safeParseStats(raw?: string): { label: string; value: string }[] {
  if (!raw?.trim()) return [];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed;
  } catch {
    // not JSON — fall through to line parsing
  }
  return raw
    .split(/\r?\n/)
    .map((line) => {
      const i = line.indexOf(":");
      if (i <= 0) return null;
      const label = stripHtml(line.slice(0, i)).trim();
      const value = stripHtml(line.slice(i + 1)).trim();
      return label && value ? { label, value } : null;
    })
    .filter((s): s is { label: string; value: string } => s !== null);
}

/* ── Public API: Articles ───────────────────────────── */

export async function getArticles(options: { category?: string; limit?: number } = {}): Promise<Article[]> {
  const data = await fetchGraphQL<{ posts: { nodes: WpPost[] } }>(
    GET_ARTICLES,
    { first: options.limit ?? 12, category: options.category },
    { tags: ["wordpress", "articles"] },
  );

  if (data?.posts?.nodes?.length) return data.posts.nodes.map(mapPost);

  // let articles = [...GET_ARTICLES];
  // if (options.category) {
  //   articles = articles.filter((a) => a.category.toLowerCase() === options.category!.toLowerCase());
  // }
  // return articles.slice(0, options.limit ?? 12);
  // Only return real API results; if none, return empty array
  return data?.posts?.nodes?.length ? data.posts.nodes.map(mapPost) : [];
}

export async function getArticleBySlug(slug: string): Promise<Article | null> {
  const data = await fetchGraphQL<{ post: WpPost | null }>(
    GET_ARTICLE_BY_SLUG,
    { slug },
    { tags: ["wordpress", "articles", `article:${slug}`] },
  );

  return data?.post ? mapPost(data.post) : null;
}

export async function getAllArticleSlugs(): Promise<{ slug: string; modified?: string }[]> {
  const data = await fetchGraphQL<{ posts: { nodes: { slug: string; modified: string }[] } }>(
    GET_ALL_ARTICLE_SLUGS,
    {},
    { tags: ["wordpress", "articles"] },
  );
  return data?.posts?.nodes?.length ? data.posts.nodes : [];
}

export async function getFeaturedArticles(limit = 3): Promise<Article[]> {
  const articles = await getArticles({ limit: 24 });
  const featured = articles.filter((a) => a.featured);
  return (featured.length ? featured : articles).slice(0, limit);
}

/* ── Public API: Wiki ───────────────────────────────── */

export async function getWikiEntries(category: WikiCategorySlug): Promise<WikiEntry[]> {
  const names = WIKI_GRAPHQL_NAMES[category];
  const data = await fetchGraphQL<Record<string, { nodes: WpWikiNode[] }>>(
    wikiEntriesQuery(names.plural),
    {},
    { tags: ["wordpress", "wiki", `wiki:${category}`] },
  );

  const nodes = data?.[names.plural]?.nodes;
  return nodes?.length ? nodes.map((n) => mapWikiNode(n, category)) : [];
}

export async function getWikiEntry(category: WikiCategorySlug, slug: string): Promise<WikiEntry | null> {
  const names = WIKI_GRAPHQL_NAMES[category];
  const data = await fetchGraphQL<Record<string, WpWikiNode | null>>(
    wikiEntryBySlugQuery(names.singular),
    { slug },
    { tags: ["wordpress", "wiki", `wiki:${category}:${slug}`] },
  );

  const node = data?.[names.singular];
  return node ? mapWikiNode(node, category) : null;
}

export async function getAllWikiEntries(): Promise<WikiEntry[]> {
  const categories: WikiCategorySlug[] = [
    "characters",
    "vehicles",
    "locations",
    "weapons",
    "missions",
    "businesses",
    "gangs",
    "easter-eggs",
  ];

  const results = await Promise.all(
    categories.map(async (category) => {
      const names = WIKI_GRAPHQL_NAMES[category];
      const data = await fetchGraphQL<Record<string, { nodes: WpWikiNode[] }>>(
        wikiEntriesQuery(names.plural),
        { first: 50 },
        { tags: ["wordpress", "wiki", `wiki:${category}`] },
      );
      const nodes = data?.[names.plural]?.nodes;
      return nodes?.length ? nodes.map((n) => mapWikiNode(n, category)) : [];
    })
  );

  return results.flat();
}

/* ── Public API: Media Gallery ──────────────────────── */

interface WpGaleryNode {
  id: string;
  title: string;
  date?: string;
  featuredImage?: { node: WpImage };
  galeryFields?: { category?: string[] | string | null; videourl?: string | null; wallpaperurl?: string | null };
  wikifields?: { summary?: string; stats?: string };
}

function toImage(img: WpImage, fallbackAlt: string): ImageAsset {
  return {
    url: img.sourceUrl,
    alt: img.altText || fallbackAlt,
    width: img.mediaDetails?.width,
    height: img.mediaDetails?.height,
  };
}

const CMS_HOST = process.env.WORDPRESS_HOSTNAME || "cms.vicecityfiles.com";

function mapGaleryNode(node: WpGaleryNode): MediaItem | null {
  const title = stripHtml(node.title);
  const fields = node.galeryFields ?? {};
  const stats = safeParseStats(node.wikifields?.stats);
  const stat = (...labels: string[]) => stats.find((s) => labels.includes(s.label.toLowerCase()))?.value;

  const rawCategory = Array.isArray(fields.category) ? fields.category[0] : fields.category;
  const youtubeId = parseYouTubeId(fields.videourl ?? undefined);
  const wallpaperUrl = fields.wallpaperurl || undefined;
  const kind = parseMediaKind(rawCategory) ?? (youtubeId ? "video" : "wallpaper");

  // Image: featured image → the wallpaper file itself (if it's on the CMS) → YouTube thumbnail.
  let image: ImageAsset | null = null;
  if (node.featuredImage) image = toImage(node.featuredImage.node, title);
  else if (wallpaperUrl && new URL(wallpaperUrl, `https://${CMS_HOST}`).hostname === CMS_HOST)
    image = { url: wallpaperUrl, alt: title };
  else if (youtubeId) image = youtubeThumbnail(youtubeId, title);
  if (!image) return null; // nothing to show

  return {
    id: node.id,
    kind,
    title,
    caption: stripHtml(node.wikifields?.summary) || undefined,
    image,
    youtubeId,
    fullUrl: wallpaperUrl,
    credit: stat("credit", "artist", "by"),
    creditUrl: stat("credit url", "artist url", "link"),
    date: node.date,
  };
}

export type MediaLibrary = Record<MediaKind, MediaItem[]>;

/** Every published gallery post, grouped by its `galerycategory`. */
export async function getMediaLibrary(): Promise<MediaLibrary> {
  const data = await fetchGraphQL<{ galeries: { nodes: WpGaleryNode[] } }>(
    GET_GALERY_ITEMS,
    { first: 100 },
    { tags: ["wordpress", "galery"] },
  );
  const items = (data?.galeries?.nodes ?? []).map(mapGaleryNode).filter((i): i is MediaItem => i !== null);
  const of = (kind: MediaKind) => items.filter((i) => i.kind === kind);
  return { wallpaper: of("wallpaper"), fanart: of("fanart"), video: of("video"), breakdown: of("breakdown") };
}

/* ── Public API: City Grid map image ────────────────── */

/**
 * Map art for the City Grid. Upload an image to the WordPress media library with the
 * slug `city-grid-map` to replace the built-in illustrated map. Returns null if absent.
 */
export async function getMapImage(): Promise<ImageAsset | null> {
  const data = await fetchGraphQL<{ mediaItem: WpImage | null }>(GET_MAP_IMAGE, {}, { tags: ["wordpress", "map"] });
  const item = data?.mediaItem;
  if (!item?.sourceUrl) return null;
  return {
    url: item.sourceUrl,
    alt: item.altText || "Map of Leonida",
    width: item.mediaDetails?.width,
    height: item.mediaDetails?.height,
  };
}

/* ── Public API: interactive map ────────────────────── */

type AcfSelect = string | string[] | null | undefined;
const firstOf = (v: AcfSelect) => (Array.isArray(v) ? v[0] : v) ?? undefined;

interface WpMapCategoryNode {
  databaseId: number;
  slug: string;
  name: string;
  parentDatabaseId: number | null;
  mapcategoryfields?: {
    icon?: AcfSelect;
    color?: string | null;
    order?: number | null;
    section?: AcfSelect;
    visible?: boolean | null;
    trackable?: boolean | null;
    info?: string | null;
  } | null;
  mapCounts?: { total?: number | null; needed?: number | null } | null;
}

interface WpMapLocationNode {
  slug: string;
  title: string;
  content?: string | null;
  mapCategories?: { nodes: { slug: string }[] };
  featuredImage?: { node: { sourceUrl: string; altText: string } } | null;
  maplocationfields?: {
    x?: number | null;
    y?: number | null;
    status?: AcfSelect;
    spoiler?: boolean | null;
    map?: AcfSelect;
    videoUrl?: string | null;
    sourceCredit?: string | null;
    photo?: { node: { sourceUrl: string; altText: string } } | null;
    region?: { nodes: { slug: string; title?: string | null }[] } | null;
  } | null;
  mapExtras?: {
    approximate?: boolean | null;
    regionSlug?: string | null;
    regionTitle?: string | null;
    wiki?: string | null;
  } | null;
}

const MAP_SECTIONS: MapSection[] = ["locations", "collectibles", "activities"];
const MAP_STATUSES: MapStatus[] = ["confirmed", "likely", "rumor"];
const MAP_PAGE = 100; // WPGraphQL's default maximum per page
const MAP_MAX_PAGES = 100; // up to 10,000 pins

/**
 * Interactive-map data from WordPress (ACF map fields plus the VCF Map Tools plugin). Location and category ids are their slugs,
 * so "found" progress stays valid when the map moves from the built-in dataset to WordPress.
 * Falls back to the built-in Leonida dataset while WordPress has no map locations (or is down).
 */
export async function getMapData(): Promise<MapDataset> {
  const tags = ["wordpress", "map"];
  type Cats = {
    mapCategories: { pageInfo: { hasNextPage: boolean; endCursor: string | null }; nodes: WpMapCategoryNode[] };
  };
  // Without VCF Map Tools 1.1 `mapCounts` doesn't exist, so fall back to the plain query.
  let catQuery = GET_MAP_CATEGORIES;
  const terms: WpMapCategoryNode[] = [];
  let catAfter: string | null = null;
  for (let page = 0; page < 10; page++) {
    let data: Cats | null = await fetchGraphQL<Cats>(catQuery, { after: catAfter }, { tags });
    if (!data && page === 0 && catQuery === GET_MAP_CATEGORIES) {
      catQuery = GET_MAP_CATEGORIES_NO_COUNTS;
      data = await fetchGraphQL<Cats>(catQuery, { after: catAfter }, { tags });
    }
    if (!data?.mapCategories) break;
    terms.push(...data.mapCategories.nodes);
    if (!data.mapCategories.pageInfo?.hasNextPage) break;
    catAfter = data.mapCategories.pageInfo.endCursor;
  }
  if (!terms.length) return LEONIDA_MAP;

  type Page = { mapLocations: { pageInfo: { hasNextPage: boolean; endCursor: string | null }; nodes: WpMapLocationNode[] } };
  // Older VCF Map Tools has no `mapExtras.wiki`, and without the plugin there's no `mapExtras`:
  // step down through the queries until one works.
  let query = GET_MAP_LOCATIONS;
  const nodes: WpMapLocationNode[] = [];
  let after: string | null = null;
  for (let page = 0; page < MAP_MAX_PAGES; page++) {
    let data: Page | null = await fetchGraphQL<Page>(query, { first: MAP_PAGE, after }, { tags });
    if (!data && page === 0) {
      for (const fallback of [GET_MAP_LOCATIONS_NO_WIKI, GET_MAP_LOCATIONS_NO_EXTRAS]) {
        query = fallback;
        data = await fetchGraphQL<Page>(query, { first: MAP_PAGE, after }, { tags });
        if (data) break;
      }
    }
    if (!data?.mapLocations) break;
    nodes.push(...data.mapLocations.nodes);
    if (!data.mapLocations.pageInfo.hasNextPage) break;
    after = data.mapLocations.pageInfo.endCursor;
  }
  if (!nodes.length) return LEONIDA_MAP;

  const isGroup = (t: WpMapCategoryNode) => !t.parentDatabaseId;
  const groupSlugById = new Map(terms.filter(isGroup).map((t) => [t.databaseId, t.slug]));

  const groups: MapGroup[] = terms.filter(isGroup).map((t, i) => {
    const section = firstOf(t.mapcategoryfields?.section) as MapSection | undefined;
    return {
      id: t.slug,
      title: t.name,
      section: section && MAP_SECTIONS.includes(section) ? section : "locations",
      order: t.mapcategoryfields?.order ?? i,
    };
  });

  const categories: MapCategory[] = terms
    .filter((t) => !isGroup(t) && groupSlugById.has(t.parentDatabaseId!))
    .map((t, i) => ({
      id: t.slug,
      slug: t.slug,
      title: t.name,
      groupId: groupSlugById.get(t.parentDatabaseId!)!,
      icon: firstOf(t.mapcategoryfields?.icon) || "pin",
      color: t.mapcategoryfields?.color || "#00e5ff",
      order: t.mapcategoryfields?.order ?? i,
      visible: t.mapcategoryfields?.visible ?? true,
      trackable: t.mapcategoryfields?.trackable ?? false,
      ...(t.mapcategoryfields?.info ? { info: t.mapcategoryfields.info } : {}),
      ...(t.mapCounts?.total ? { total: t.mapCounts.total } : {}),
      ...(t.mapCounts?.needed ? { needed: t.mapCounts.needed } : {}),
    }));
  const categoryIds = new Set(categories.map((c) => c.id));

  const { width, height } = LEONIDA_MAP.art;
  const locations: MapLocation[] = [];
  for (const n of nodes) {
    const f = n.maplocationfields ?? {};
    const extras = n.mapExtras ?? {};
    const categoryId = n.mapCategories?.nodes.find((c) => categoryIds.has(c.slug))?.slug;
    const mapSlug = firstOf(f.map);
    if (!categoryId || (mapSlug && mapSlug !== LEONIDA_MAP.art.slug)) continue;
    if (f.x == null || f.y == null || f.x < 0 || f.y < 0 || f.x > width || f.y > height) continue;
    const status = firstOf(f.status) as MapStatus | undefined;
    const description = n.content ? stripHtml(n.content) : "";
    const image = f.photo?.node ?? n.featuredImage?.node;
    const acfRegion = f.region?.nodes?.[0];
    const region = extras.regionSlug
      ? { slug: extras.regionSlug, title: extras.regionTitle || extras.regionSlug }
      : acfRegion
        ? { slug: acfRegion.slug, title: acfRegion.title || acfRegion.slug }
        : undefined;
    locations.push({
      id: n.slug,
      slug: n.slug,
      title: n.title,
      categoryId,
      x: f.x,
      y: f.y,
      status: status && MAP_STATUSES.includes(status) ? status : "confirmed",
      ...(description ? { description } : {}),
      ...(image?.sourceUrl ? { image: { url: image.sourceUrl, alt: image.altText || n.title } } : {}),
      ...(region ? { region } : {}),
      ...(f.spoiler ? { spoiler: true } : {}),
      ...(extras.approximate ? { approximate: true } : {}),
      ...(extras.wiki ? { wiki: extras.wiki } : {}),
      ...(f.sourceCredit ? { credit: f.sourceCredit } : {}),
      ...(f.videoUrl ? { videoUrl: f.videoUrl } : {}),
    });
  }
  if (!locations.length) return LEONIDA_MAP;

  return { art: LEONIDA_MAP.art, groups, categories, locations, regions: LEONIDA_MAP.regions, sample: false };
}
