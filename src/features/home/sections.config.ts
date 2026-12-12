import type { ArticlePillVariant } from "@/features/articles/ArticleCard";
import type { CategorySlug } from "@/types";

export type SectionTone = "base" | "elevated";

export type HomeSectionConfig =
  | {
      id: "hero";
      type: "hero";
    }
  | {
      id: "shows";
      type: "shows";
      tone: SectionTone;
    }
  | {
      id: "latest";
      type: "latest";
      title: string;
      subtitle: string;
      limit: number;
      tone: SectionTone;
    }
  | {
      id: string;
      type: "category";
      category: CategorySlug;
      title: string;
      subtitle: string;
      pillVariant: ArticlePillVariant;
      limit: number;
      viewAllHref: string;
      tone: SectionTone;
    }
  | {
      id: "originals";
      type: "originals";
      title: string;
      subtitle: string;
      tone: SectionTone;
    };

export const HOME_SECTIONS: readonly HomeSectionConfig[] = [
  {
    id: "hero",
    type: "hero",
  },
  {
    id: "shows",
    type: "shows",
    tone: "elevated",
  },
  {
    id: "latest",
    type: "latest",
    title: "Latest News",
    subtitle: "Top stories and fresh updates from India and around the world.",
    limit: 8,
    tone: "base",
  },
  {
    id: "politiq",
    type: "category",
    category: "politiq",
    title: "PolitiQ",
    subtitle: "Politics, policy, governance, and civic accountability simplified for Gen Z.",
    pillVariant: "white-blue",
    limit: 6,
    viewAllHref: "/politiq",
    tone: "elevated",
  },
  {
    id: "social-samaaj",
    type: "category",
    category: "social-samaaj",
    title: "Social Samaaj",
    subtitle: "Society, communities, public issues, education, and human stories across India.",
    pillVariant: "white-blue",
    limit: 6,
    viewAllHref: "/social-samaaj",
    tone: "base",
  },
  {
    id: "originals",
    type: "originals",
    title: "Originals",
    subtitle: "In-depth videos, explainers and stories from the Khabar By GenZ team.",
    tone: "elevated",
  },
  {
    id: "private-patrachaar",
    type: "category",
    category: "private-patrachaar",
    title: "Private Patrachaar",
    subtitle: "Sharp letters, unfiltered essays, youth opinions, and personal dispatches.",
    pillVariant: "red-white",
    limit: 6,
    viewAllHref: "/private-patrachaar",
    tone: "base",
  },
  {
    id: "desi-archive",
    type: "category",
    category: "desi-archive",
    title: "Desi Archive",
    subtitle: "Heritage, history, architecture, crafts, and cultural roots revisited.",
    pillVariant: "red-white",
    limit: 6,
    viewAllHref: "/desi-archive",
    tone: "elevated",
  },
  {
    id: "entertainment-zila",
    type: "category",
    category: "entertainment-zila",
    title: "Entertainment Zila",
    subtitle: "Cinema, music, OTT releases, pop culture, and digital creator spotlights.",
    pillVariant: "red-white",
    limit: 6,
    viewAllHref: "/entertainment-zila",
    tone: "base",
  },
  {
    id: "genz-awaaz",
    type: "category",
    category: "genz-awaaz",
    title: "GenZ Awaaz",
    subtitle: "Campus voices, youth movements, trends, lifestyle, and unfiltered perspectives.",
    pillVariant: "white-blue",
    limit: 6,
    viewAllHref: "/genz-awaaz",
    tone: "elevated",
  },
  {
    id: "geo-tea",
    type: "category",
    category: "geo-tea",
    title: "Geo Tea",
    subtitle: "Global affairs, geopolitics, diplomacy, and world stories that hit home.",
    pillVariant: "red-white",
    limit: 6,
    viewAllHref: "/geo-tea",
    tone: "base",
  },
] as const;
