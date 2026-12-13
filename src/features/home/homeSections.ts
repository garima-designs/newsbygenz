import type { ArticlePillVariant } from "@/features/articles/ArticleCard";
import type { HomepageSectionOrderItem } from "@/server/repositories/homepage.service";
import type { Article, CategoryConfig, Show, Video } from "@/types";
import type { SectionTone } from "./sections.config";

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

  type DraftBelowHero =
    | { id: "shows"; type: "shows"; shows: readonly Show[] }
    | { id: "latest"; type: "latest"; articles: readonly Article[] }
    | {
        id: string;
        type: "category";
        category: CategoryConfig;
        pillVariant: ArticlePillVariant;
        articles: readonly Article[];
      }
    | { id: "originals"; type: "originals"; videos: readonly Video[] };

  const orderedCategoryBlocks: DraftBelowHero[] = activeCategories
    .filter((cat) => {
      if (cat.showOnHomepage === false) return false;
      if (!isVisible(cat.slug)) return false;
      const articles = categoryArticlesBySlug[cat.slug] ?? [];
      return articles.length > 0;
    })
    .map((category) => ({
      id: category.slug,
      type: "category" as const,
      category,
      pillVariant: "white-blue" as ArticlePillVariant,
      articles: categoryArticlesBySlug[category.slug] ?? [],
    }));

  // Latest News always follows Hero, then category blocks strictly in Admin > Categories order.
  const mainFeed: DraftBelowHero[] = [];
  const hasLatest = latestArticles.length > 0 && isVisible("latest");
  if (hasLatest) {
    mainFeed.push({ id: "latest", type: "latest", articles: latestArticles });
  }
  mainFeed.push(...orderedCategoryBlocks);

  const defaultInsertIdx = (hasLatest ? 1 : 0) + Math.min(2, orderedCategoryBlocks.length);
  const specialBlocks: Array<{ id: "shows" | "originals"; block: DraftBelowHero }> = [];
  if (shows.length > 0 && isVisible("shows")) {
    specialBlocks.push({ id: "shows", block: { id: "shows", type: "shows", shows } });
  }
  if (videos.length > 0 && isVisible("originals")) {
    specialBlocks.push({ id: "originals", block: { id: "originals", type: "originals", videos } });
  }

  const belowHeroDraft: DraftBelowHero[] = [...mainFeed];
  if (specialBlocks.length > 0) {
    if (sectionOverrides.length === 0) {
      belowHeroDraft.splice(defaultInsertIdx, 0, ...specialBlocks.map((entry) => entry.block));
    } else {
      // Allow Admin Homepage Manager overrides to move Shows / Originals while preserving category order.
      const entriesWithIndex = specialBlocks
        .map((entry) => {
          const secOrder = overrideMap.get(entry.id)?.order;
          if (typeof secOrder !== "number") {
            return {
              ...entry,
              insertAfterId: null as string | null,
              explicitOrder: null as number | null,
            };
          }
          let beforeCount = 0;
          for (const item of mainFeed) {
            const itemOrder = overrideMap.get(item.id)?.order;
            if (typeof itemOrder === "number" && itemOrder < secOrder) {
              beforeCount += 1;
            }
          }
          return {
            ...entry,
            insertAfterId:
              beforeCount === 0 ? "__START__" : (mainFeed[beforeCount - 1]?.id ?? null),
            explicitOrder: secOrder,
          };
        })
        .sort((a, b) => (a.explicitOrder ?? 999) - (b.explicitOrder ?? 999));

      for (const entry of entriesWithIndex) {
        if (entry.explicitOrder === null) {
          const anchor = defaultInsertIdx > 0 ? mainFeed[defaultInsertIdx - 1]?.id : "__START__";
          const anchorPos =
            anchor === "__START__" ? 0 : belowHeroDraft.findIndex((item) => item.id === anchor) + 1;
          belowHeroDraft.splice(anchorPos > 0 ? anchorPos : belowHeroDraft.length, 0, entry.block);
        } else if (entry.insertAfterId === "__START__") {
          belowHeroDraft.unshift(entry.block);
        } else {
          const anchorPos = belowHeroDraft.findIndex((item) => item.id === entry.insertAfterId);
          belowHeroDraft.splice(
            anchorPos >= 0 ? anchorPos + 1 : belowHeroDraft.length,
            0,
            entry.block
          );
        }
      }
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
