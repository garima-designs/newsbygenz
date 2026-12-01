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
 * Selects up to 4 featured slides, or falls back gracefully to the latest
 * published article when no featured articles are available.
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
