import type { Locale } from "@/i18n/config";

export const OFFICIAL_CATEGORY_SLUGS = [
  "politiq",
  "social-samaaj",
  "private-patrachaar",
  "desi-archive",
  "entertainment-zila",
  "genz-awaaz",
  "geo-tea",
] as const;

export const CATEGORY_SLUGS = OFFICIAL_CATEGORY_SLUGS;

export type OfficialCategorySlug = (typeof OFFICIAL_CATEGORY_SLUGS)[number];
export type CategorySlug = string;

export const POLITIQ_TAGS = [
  "Governance",
  "Parliament",
  "Diplomacy",
  "Elections",
  "Legal",
  "Policy",
] as const;

export const SOCIAL_SAMAAJ_TAGS = [
  "Civic Life",
  "Education",
  "People",
  "Mental Health",
  "Culture",
  "Society",
] as const;

export const PRIVATE_PATRACHAAR_TAGS = [
  "Letters",
  "Opinions",
  "Essays",
  "Perspectives",
  "Debate",
] as const;

export const DESI_ARCHIVE_TAGS = [
  "Heritage",
  "History",
  "Architecture",
  "Traditions",
  "Archive",
] as const;

export const ENTERTAINMENT_ZILA_TAGS = [
  "Cinema",
  "Music",
  "OTT",
  "Pop Culture",
  "Creators",
] as const;

export const GENZ_AWAAZ_TAGS = [
  "Campus",
  "Voices",
  "Trends",
  "Lifestyle",
  "Career",
  "Gaming",
] as const;

export const GEO_TEA_TAGS = [
  "World",
  "Diplomacy",
  "Geopolitics",
  "Global Youth",
  "Explainers",
] as const;

export const CATEGORY_TAGS_MAP: Record<OfficialCategorySlug, readonly string[]> = {
  politiq: POLITIQ_TAGS,
  "social-samaaj": SOCIAL_SAMAAJ_TAGS,
  "private-patrachaar": PRIVATE_PATRACHAAR_TAGS,
  "desi-archive": DESI_ARCHIVE_TAGS,
  "entertainment-zila": ENTERTAINMENT_ZILA_TAGS,
  "genz-awaaz": GENZ_AWAAZ_TAGS,
  "geo-tea": GEO_TEA_TAGS,
};

export type PolitiqTag = (typeof POLITIQ_TAGS)[number];
export type GenzTag = (typeof GENZ_AWAAZ_TAGS)[number];
export type SamajikVibeTag = (typeof SOCIAL_SAMAAJ_TAGS)[number];
export type HisaabKitaabTag = string;
export type HustleTag = string;
export type CategoryTag = string;

export interface CategoryConfig {
  id: string;
  slug: string;
  label: string;
  labelHi?: string;
  nameHi?: string;
  description: string;
  descriptionHi?: string;
  subTopics?: readonly string[];
  color?: string;
  showInNav?: boolean;
  showOnHomepage?: boolean;
  order?: number;
  legacySlugs?: readonly string[];
}

export const CATEGORIES: readonly CategoryConfig[] = [
  {
    id: "politiq",
    slug: "politiq",
    label: "PolitiQ",
    description: "Politics, policy, governance, and civic accountability simplified for Gen Z.",
    subTopics: POLITIQ_TAGS,
    color: "#0d44dc",
    showInNav: true,
    showOnHomepage: true,
    order: 1,
    legacySlugs: ["politics"],
  },
  {
    id: "social-samaaj",
    slug: "social-samaaj",
    label: "Social Samaaj",
    description: "Society, communities, public issues, education, and human stories across India.",
    subTopics: SOCIAL_SAMAAJ_TAGS,
    color: "#e6242d",
    showInNav: true,
    showOnHomepage: true,
    order: 2,
    legacySlugs: ["social-samaj"],
  },
  {
    id: "private-patrachaar",
    slug: "private-patrachaar",
    label: "Private Patrachaar",
    description: "Sharp letters, unfiltered essays, youth opinions, and personal dispatches.",
    subTopics: PRIVATE_PATRACHAAR_TAGS,
    color: "#0d44dc",
    showInNav: true,
    showOnHomepage: true,
    order: 3,
    legacySlugs: ["private-patrachar"],
  },
  {
    id: "desi-archive",
    slug: "desi-archive",
    label: "Desi Archive",
    description: "Heritage, history, architecture, crafts, and cultural roots revisited.",
    subTopics: DESI_ARCHIVE_TAGS,
    color: "#0d44dc",
    showInNav: true,
    showOnHomepage: true,
    order: 4,
    legacySlugs: ["the-desi-archive", "virasaat"],
  },
  {
    id: "entertainment-zila",
    slug: "entertainment-zila",
    label: "Entertainment Zila",
    description: "Cinema, music, OTT releases, pop culture, and digital creator spotlights.",
    subTopics: ENTERTAINMENT_ZILA_TAGS,
    color: "#e6242d",
    showInNav: true,
    showOnHomepage: true,
    order: 5,
    legacySlugs: ["zila-entertainment"],
  },
  {
    id: "genz-awaaz",
    slug: "genz-awaaz",
    label: "GenZ Awaaz",
    description: "Campus voices, youth movements, trends, lifestyle, and unfiltered perspectives.",
    subTopics: GENZ_AWAAZ_TAGS,
    color: "#0d44dc",
    showInNav: true,
    showOnHomepage: true,
    order: 6,
    legacySlugs: ["gen-z-awaaz"],
  },
  {
    id: "geo-tea",
    slug: "geo-tea",
    label: "Geo Tea",
    description: "Global affairs, geopolitics, diplomacy, and world stories that hit home.",
    subTopics: GEO_TEA_TAGS,
    color: "#e6242d",
    showInNav: true,
    showOnHomepage: true,
    order: 7,
    legacySlugs: ["geotea"],
  },
] as const;

/** Static legacy category slug -> canonical category slug map for zero-DB 301 redirects. */
export const LEGACY_CATEGORY_REDIRECTS: Record<string, string> = {
  politics: "politiq",
  "social-samaj": "social-samaaj",
  "private-patrachar": "private-patrachaar",
  "the-desi-archive": "desi-archive",
  virasaat: "desi-archive",
  "zila-entertainment": "entertainment-zila",
  "gen-z-awaaz": "genz-awaaz",
  geotea: "geo-tea",
};

/** Fallback English display labels for legacy non-official categories that may remain in DB. */
export const LEGACY_OTHER_CATEGORY_LABELS: Record<string, string> = {
  hustle: "Hustle",
  "hisaab-kitaab": "Hisaab Kitaab",
  "sports-zila": "Sports Zila",
  genz: "Social Circuit",
  "samajik-vibe": "Samaj Central",
};

export function isOfficialCategorySlug(value: string): value is OfficialCategorySlug {
  return (OFFICIAL_CATEGORY_SLUGS as readonly string[]).includes(value);
}

export function isCategorySlug(value: string): value is CategorySlug {
  return (
    isOfficialCategorySlug(value) ||
    Object.prototype.hasOwnProperty.call(LEGACY_OTHER_CATEGORY_LABELS, value)
  );
}

export function getCategoryBySlug(slug: string): CategoryConfig | undefined {
  const normalized = slug.trim().toLowerCase();
  const canonical = LEGACY_CATEGORY_REDIRECTS[normalized] ?? normalized;
  return CATEGORIES.find((category) => category.slug === canonical);
}

export function getTagsForCategory(slug: CategorySlug): readonly string[] {
  return (CATEGORY_TAGS_MAP as Record<string, readonly string[]>)[slug] ?? [];
}

export function isValidTagForCategory(category: CategorySlug, tag: string): boolean {
  const allowed = getTagsForCategory(category);
  if (allowed.length === 0) return false;
  return allowed.includes(tag);
}

function titleCaseSlugFallback(slug: string): string {
  return slug
    .trim()
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

/**
 * Resolves the human-readable category name (Hindi if filled in admin/dictionary when locale="hi",
 * otherwise English label). Never returns a raw slug or uppercase slug like "ZILA-ENTERTAINMENT".
 */
export function resolveCategoryDisplayName(
  slug: string,
  locale: Locale = "en",
  categoriesList?: readonly CategoryConfig[] | null,
  dictCategories?: Record<string, { label?: string }>
): string {
  const rawSlug = String(slug || "")
    .trim()
    .toLowerCase();
  if (!rawSlug) return "";
  const canonicalSlug = LEGACY_CATEGORY_REDIRECTS[rawSlug] ?? rawSlug;

  const fromList =
    categoriesList?.find((c) => c.slug === rawSlug) ??
    categoriesList?.find((c) => c.slug === canonicalSlug) ??
    categoriesList?.find((c) => (c.legacySlugs ?? []).includes(rawSlug));

  if (fromList) {
    const listHi =
      fromList.labelHi?.trim() || (fromList as { nameHi?: string }).nameHi?.trim() || "";
    if (locale === "hi" && listHi) {
      return listHi;
    }
    const dictHi = dictCategories?.[rawSlug]?.label ?? dictCategories?.[canonicalSlug]?.label;
    if (locale === "hi" && dictHi?.trim()) {
      return dictHi.trim();
    }
    if (fromList.label?.trim()) {
      return fromList.label.trim();
    }
  }

  const fromDict = dictCategories?.[rawSlug]?.label ?? dictCategories?.[canonicalSlug]?.label;
  if (locale === "hi" && fromDict?.trim()) {
    return fromDict.trim();
  }

  const fromOfficial = getCategoryBySlug(canonicalSlug);
  if (fromOfficial) {
    return fromOfficial.label;
  }

  if (LEGACY_OTHER_CATEGORY_LABELS[rawSlug]) {
    return LEGACY_OTHER_CATEGORY_LABELS[rawSlug];
  }

  if (fromDict?.trim()) {
    return fromDict.trim();
  }

  return titleCaseSlugFallback(canonicalSlug);
}
