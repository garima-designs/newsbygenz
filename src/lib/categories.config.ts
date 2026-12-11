export const CATEGORY_SLUGS = [
  "politiq",
  "genz",
  "samajik-vibe",
  "hisaab-kitaab",
  "hustle",
  "virasaat",
  "sports-zila",
] as const;

export type CategorySlug = (typeof CATEGORY_SLUGS)[number];

export const POLITIQ_TAGS = [
  "Governance",
  "Parliament",
  "Diplomacy",
  "Elections",
  "Legal",
  "Policy",
] as const;

export const GENZ_TAGS = ["Campus", "Gaming", "Trends", "Lifestyle", "Voices", "Career"] as const;

export const SAMAJIK_VIBE_TAGS = [
  "Civic Life",
  "Education",
  "People",
  "Mental Health",
  "Culture",
  "Travel",
] as const;

export const HISAAB_KITAAB_TAGS = [
  "Markets",
  "Budget",
  "Finance",
  "Economy",
  "Policy",
  "Jobs",
] as const;

export const HUSTLE_TAGS = [
  "Startups",
  "Creators",
  "Side-Hustle",
  "Gig Economy",
  "Skills",
  "Work Culture",
] as const;

export const CATEGORY_TAGS_MAP: Record<CategorySlug, readonly string[]> = {
  politiq: POLITIQ_TAGS,
  genz: GENZ_TAGS,
  "samajik-vibe": SAMAJIK_VIBE_TAGS,
  "hisaab-kitaab": HISAAB_KITAAB_TAGS,
  hustle: HUSTLE_TAGS,
  virasaat: [],
  "sports-zila": [],
};

export type PolitiqTag = (typeof POLITIQ_TAGS)[number];
export type GenzTag = (typeof GENZ_TAGS)[number];
export type SamajikVibeTag = (typeof SAMAJIK_VIBE_TAGS)[number];
export type HisaabKitaabTag = (typeof HISAAB_KITAAB_TAGS)[number];
export type HustleTag = (typeof HUSTLE_TAGS)[number];
export type CategoryTag = PolitiqTag | GenzTag | SamajikVibeTag | HisaabKitaabTag | HustleTag;

export interface CategoryConfig {
  id: CategorySlug;
  slug: CategorySlug;
  label: string;
  labelHi?: string;
  description: string;
  descriptionHi?: string;
  subTopics?: readonly string[];
  color?: string;
  showInNav?: boolean;
}

export const CATEGORIES: readonly CategoryConfig[] = [
  {
    id: "politiq",
    slug: "politiq",
    label: "PolitiQ",
    description: "Politics, policy, and power - simplified for a new generation.",
    subTopics: POLITIQ_TAGS,
  },
  {
    id: "genz",
    slug: "genz",
    label: "Social Circuit",
    description: "Youth, ideas, trends and stories that matter to Gen Z.",
    subTopics: GENZ_TAGS,
  },
  {
    id: "samajik-vibe",
    slug: "samajik-vibe",
    label: "Samaj Central",
    description: "Society, people, changemakers and stories that shape our world.",
    subTopics: SAMAJIK_VIBE_TAGS,
  },
  {
    id: "hisaab-kitaab",
    slug: "hisaab-kitaab",
    label: "Hisaab Kitaab",
    description: "Budgets, policies, markets and money matters - explained for GenZ.",
    subTopics: HISAAB_KITAAB_TAGS,
  },
  {
    id: "hustle",
    slug: "hustle",
    label: "Hustle",
    description: "Startups, side-hustles, creators and the GenZ grind.",
    subTopics: HUSTLE_TAGS,
  },
  {
    id: "virasaat",
    slug: "virasaat",
    label: "The Desi Archive",
    description: "Heritage, history, architecture, and cultural roots revisited.",
  },
  {
    id: "sports-zila",
    slug: "sports-zila",
    label: "Sports Zila",
    description: "Cricket, athletics, tournaments, and rising sporting icons.",
  },
] as const;

export function isCategorySlug(value: string): value is CategorySlug {
  return (CATEGORY_SLUGS as readonly string[]).includes(value);
}

export function getCategoryBySlug(slug: string): CategoryConfig | undefined {
  return CATEGORIES.find((category) => category.slug === slug);
}

export function getTagsForCategory(slug: CategorySlug): readonly string[] {
  return CATEGORY_TAGS_MAP[slug];
}

export function isValidTagForCategory(category: CategorySlug, tag: string): boolean {
  const allowed = CATEGORY_TAGS_MAP[category];
  if (allowed.length === 0) return false;
  return allowed.includes(tag);
}
