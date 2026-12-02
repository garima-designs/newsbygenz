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
    title: "PoliticQ",
    subtitle: "Politics, policy, and power - simplified for a new generation.",
    pillVariant: "white-blue",
    limit: 6,
    viewAllHref: "/politiq",
    tone: "elevated",
  },
  {
    id: "genz",
    type: "category",
    category: "genz",
    title: "Social Circuit",
    subtitle: "Youth, ideas, trends and stories that matter to Gen Z.",
    pillVariant: "white-blue",
    limit: 6,
    viewAllHref: "/genz",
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
    id: "samajik-vibe",
    type: "category",
    category: "samajik-vibe",
    title: "Samaj Central",
    subtitle: "Society, people, changemakers and stories that shape our world.",
    pillVariant: "red-white",
    limit: 6,
    viewAllHref: "/samajik-vibe",
    tone: "base",
  },
  {
    id: "hisaab-kitaab",
    type: "category",
    category: "hisaab-kitaab",
    title: "Hisaab Kitaab",
    subtitle: "Budgets, policies, markets and money matters - explained for GenZ.",
    pillVariant: "red-white",
    limit: 6,
    viewAllHref: "/hisaab-kitaab",
    tone: "elevated",
  },
  {
    id: "hustle",
    type: "category",
    category: "hustle",
    title: "Hustle",
    subtitle: "Startups, side-hustles, creators and the GenZ grind.",
    pillVariant: "red-white",
    limit: 6,
    viewAllHref: "/hustle",
    tone: "base",
  },
] as const;
