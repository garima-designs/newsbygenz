import articlesData from "@/data/mock/articles.json";
import videosData from "@/data/mock/videos.json";
import { CATEGORIES } from "@/lib/categories.config";

export type AboutStatId = "stories" | "categories" | "videos" | "readers";

export interface AboutStatDefinition {
  id: AboutStatId;
  target: number;
  suffix: string;
  isPlaceholder: boolean;
}

const publishedStoriesCount = articlesData.filter((item) => item.status === "published").length;

/**
 * Newsroom stats displayed in "Khabar in Numbers" on `/about`.
 * Categories uses the live `CATEGORIES.length` (7+).
 * TODO: Replace PLACEHOLDER readers figure (and scale up story/video figures) with
 * production CMS/analytics totals once live metrics are wired.
 */
export const ABOUT_STATS: readonly AboutStatDefinition[] = [
  {
    id: "stories",
    // Live mock catalog count (placeholder scale pending live CMS API)
    target: publishedStoriesCount,
    suffix: "+",
    isPlaceholder: true,
  },
  {
    id: "categories",
    target: CATEGORIES.length,
    suffix: "+",
    isPlaceholder: false,
  },
  {
    id: "videos",
    // Live mock Originals video catalog count (placeholder scale pending YouTube Data API)
    target: videosData.length,
    suffix: "+",
    isPlaceholder: true,
  },
  {
    id: "readers",
    // PLACEHOLDER: Estimated monthly youth readership — replace with live analytics
    target: 250,
    suffix: "K+",
    isPlaceholder: true,
  },
] as const;
