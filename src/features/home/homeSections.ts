import type { ArticlePillVariant } from "@/features/articles/ArticleCard";
import type { HomepageSectionOrderItem } from "@/server/repositories/homepage.service";
import type { Article, CategoryConfig, Show, Video } from "@/types";
import type { SectionTone } from "./sections.config";

const RED_PILL_CATEGORIES = new Set([
  "private-patrachaar",
  "desi-archive",
  "entertainment-zila",
  "geo-tea",
]);

export type DynamicHomeSection =
  | {
      id: "hero";
      type: "hero";
    }
  | {
      id: "shows";
      type: "shows";
      tone: SectionTone;
      shows: readonly Show[];
    }
  | {
      id: "latest";
      type: "latest";
      tone: SectionTone;
      articles: readonly Article[];
    }
  | {
      id: string;
      type: "category";
      category: CategoryConfig;
      pillVariant: ArticlePillVariant;
      tone: SectionTone;
      articles: readonly Article[];
    }
  | {
      id: "originals";
      type: "originals";
      tone: SectionTone;
      videos: readonly Video[];
    };

export interface BuildHomeSectionsInput {
  activeCategories: readonly CategoryConfig[];
  categoryArticlesBySlug: Readonly<Record<string, readonly Article[]>>;
  sectionOverrides: readonly HomepageSectionOrderItem[];
  shows: readonly Show[];
  latestArticles: readonly Article[];
  videos: readonly Video[];
}

export function buildHomeSectionsSequence({
  activeCategories,
  categoryArticlesBySlug,
  sectionOverrides,
  shows,
  latestArticles,
  videos,
}: BuildHomeSectionsInput): DynamicHomeSection[] {
  const overrideMap = new Map(sectionOverrides.map((item) => [item.id, item]));
  const isVisible = (id: string) => overrideMap.get(id)?.visible !== false;

  const belowHeroDraft: Array<
    | { id: "shows"; type: "shows"; shows: readonly Show[] }
    | { id: "latest"; type: "latest"; articles: readonly Article[] }
    | {
        id: string;
        type: "category";
        category: CategoryConfig;
        pillVariant: ArticlePillVariant;
        articles: readonly Article[];
      }
    | { id: "originals"; type: "originals"; videos: readonly Video[] }
  > = [];

  if (shows.length > 0 && isVisible("shows")) {
    belowHeroDraft.push({ id: "shows", type: "shows", shows });
  }

  if (latestArticles.length > 0 && isVisible("latest")) {
    belowHeroDraft.push({ id: "latest", type: "latest", articles: latestArticles });
  }

  // Categories ALWAYS follow admin category order and respect showOnHomepage & non-empty count.
  const orderedCategoryBlocks = activeCategories
    .filter((cat) => {
      if (cat.showOnHomepage === false) return false;
      if (!isVisible(cat.slug)) return false;
      const articles = categoryArticlesBySlug[cat.slug] ?? [];
      return articles.length > 0;
    })
    .map((category, idx) => ({
      id: category.slug,
      type: "category" as const,
      category,
      pillVariant: (RED_PILL_CATEGORIES.has(category.slug) || idx % 2 === 1
        ? "red-white"
        : "white-blue") as ArticlePillVariant,
      articles: categoryArticlesBySlug[category.slug] ?? [],
    }));

  const originalsVisible = videos.length > 0 && isVisible("originals");

  if (originalsVisible && orderedCategoryBlocks.length >= 2) {
    belowHeroDraft.push(orderedCategoryBlocks[0], orderedCategoryBlocks[1], {
      id: "originals",
      type: "originals",
      videos,
    });
    belowHeroDraft.push(...orderedCategoryBlocks.slice(2));
  } else {
    belowHeroDraft.push(...orderedCategoryBlocks);
    if (originalsVisible) {
      belowHeroDraft.push({
        id: "originals",
        type: "originals",
        videos,
      });
    }
  }

  // Recompute alternating surface tones strictly across non-inverted blocks
  // so no two consecutive standard bands ever share the same background.
  let nonInvertedIndex = 0;
  const resolvedBelowHero: DynamicHomeSection[] = belowHeroDraft.map((item) => {
    if (item.type === "originals") {
      return {
        ...item,
        tone: "elevated",
      };
    }

    const tone: SectionTone = nonInvertedIndex % 2 === 0 ? "elevated" : "base";
    nonInvertedIndex += 1;
    return {
      ...item,
      tone,
    };
  });

  return [{ id: "hero", type: "hero" }, ...resolvedBelowHero];
}
