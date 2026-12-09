import { HERO_FEATURED_SLOTS } from "@/lib/constants";
import type { Article } from "@/types";

export function clampSlideIndex(index: number, total: number): number {
  if (total <= 0) return 0;
  if (index < 0) return 0;
  if (index >= total) return total - 1;
  return index;
}

export function getNextSlideIndex(current: number, total: number): number {
  if (total <= 1) return 0;
  return (clampSlideIndex(current, total) + 1) % total;
}

export function getPrevSlideIndex(current: number, total: number): number {
  if (total <= 1) return 0;
  return (clampSlideIndex(current, total) - 1 + total) % total;
}

/**
 * Legacy-compatible helper: selects up to 4 featured slides, or falls back cleanly
 * to the latest published article when zero featured articles exist.
 */
export function resolveHeroSlides(
  featured: readonly Article[],
  latestFallback: readonly Article[]
): Article[] {
  if (featured.length > 0) {
    return featured.slice(0, HERO_FEATURED_SLOTS);
  }
  return latestFallback.slice(0, 1);
}

function sortByPublishedDesc(articles: readonly Article[]): Article[] {
  return [...articles].sort(
    (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
  );
}

export interface ResolveHeroDataOptions {
  mode: "auto" | "manual";
  slideCount?: number;
  pinnedIds?: readonly string[];
  latestPublished: readonly Article[];
}

/**
 * Resolves the homepage Hero slides + non-hero overflow pool according to the CMS mode:
 * - `"auto"`: takes the `slideCount` most recent published articles sorted by `publishedAt` desc.
 * - `"manual"`: places published articles matching `pinnedIds` first (preserving pin order),
 *   then backfills any remaining slots up to `slideCount` with the latest published stories.
 * Never emits draft/scheduled/archived items and never duplicates by id/slug.
 */
export function resolveHeroSlidesAndPool({
  mode,
  slideCount = HERO_FEATURED_SLOTS,
  pinnedIds = [],
  latestPublished,
}: ResolveHeroDataOptions): { slides: Article[]; extraPool: Article[] } {
  const nowMs = Date.now();
  const safeCount = Math.max(1, Math.min(6, Math.round(slideCount)));
  const publishedSorted = sortByPublishedDesc(
    latestPublished.filter(
      (a) => a.status === "published" && new Date(a.publishedAt).getTime() <= nowMs
    )
  );

  if (publishedSorted.length === 0) {
    return { slides: [], extraPool: [] };
  }

  const slides: Article[] = [];
  const usedKeys = new Set<string>();

  if (mode === "manual" && pinnedIds.length > 0) {
    const byId = new Map<string, Article>();
    for (const item of publishedSorted) {
      byId.set(item.id, item);
      byId.set(item.slug, item);
    }
    for (const pinKey of pinnedIds) {
      if (slides.length >= safeCount) break;
      const hit = byId.get(pinKey);
      if (hit && !usedKeys.has(hit.id)) {
        slides.push(hit);
        usedKeys.add(hit.id);
      }
    }
  }

  // Fill remaining slots (or all slots in "auto" mode) with most recent published stories eligible for Hero
  for (const item of publishedSorted) {
    if (slides.length >= safeCount) break;
    if (item.showInHero === false) continue;
    if (!usedKeys.has(item.id)) {
      slides.push(item);
      usedKeys.add(item.id);
    }
  }

  // Fallback if all published articles had showInHero: false so hero isn't left empty when stories exist
  if (slides.length === 0) {
    for (const item of publishedSorted.slice(0, safeCount)) {
      slides.push(item);
      usedKeys.add(item.id);
    }
  }

  const extraPool = publishedSorted.filter((item) => !usedKeys.has(item.id)).slice(0, 6);

  return { slides, extraPool };
}

/**
 * Derives both the `NEXT` preview card and up to 3 right-hand side cards from the
 * same non-repeating pool, strictly excluding the currently active hero slide.
 */
export function deriveHeroSecondaryCards(
  slides: readonly Article[],
  activeIndex: number,
  extraPool: readonly Article[] = []
): { nextSlide: Article | undefined; sideArticles: Article[] } {
  if (slides.length === 0) {
    return { nextSlide: undefined, sideArticles: [] };
  }

  const safeIndex = clampSlideIndex(activeIndex, slides.length);
  const active = slides[safeIndex];

  const rotatedSlides = [...slides.slice(safeIndex + 1), ...slides.slice(0, safeIndex)];

  const orderedOthers: Article[] = [];
  const seen = new Set<string>([active.id, active.slug]);

  for (const candidate of [...rotatedSlides, ...extraPool]) {
    if (!seen.has(candidate.id) && !seen.has(candidate.slug)) {
      orderedOthers.push(candidate);
      seen.add(candidate.id);
      seen.add(candidate.slug);
    }
  }

  const nextSlide = orderedOthers[0];
  // Prefer distinct side cards that don't duplicate the NEXT preview when 4+ candidates exist;
  // otherwise gracefully use available non-active candidates with zero duplicates.
  const sideArticles =
    orderedOthers.length >= 4 ? orderedOthers.slice(1, 4) : orderedOthers.slice(0, 3);

  return { nextSlide, sideArticles };
}
