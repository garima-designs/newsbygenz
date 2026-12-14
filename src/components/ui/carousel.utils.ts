export interface CarouselMetrics {
  scrollLeft: number;
  scrollWidth: number;
  clientWidth: number;
  itemOffsets: readonly number[];
}

export interface CarouselState {
  activeIndex: number;
  canScrollPrev: boolean;
  canScrollNext: boolean;
}

const SCROLL_EPSILON = 4;

export function clampCarouselIndex(index: number, itemCount: number): number {
  if (itemCount <= 0) return 0;
  if (index < 0) return 0;
  if (index >= itemCount) return itemCount - 1;
  return index;
}

/**
 * Derives active dot index and prev/next end-disabled flags from scroll metrics.
 */
export function computeCarouselState(metrics: CarouselMetrics): CarouselState {
  const { scrollLeft, scrollWidth, clientWidth, itemOffsets } = metrics;
  const itemCount = itemOffsets.length;

  if (itemCount === 0) {
    return { activeIndex: 0, canScrollPrev: false, canScrollNext: false };
  }

  const maxScroll = Math.max(0, scrollWidth - clientWidth);
  const canScrollPrev = scrollLeft > SCROLL_EPSILON;
  const canScrollNext = maxScroll > SCROLL_EPSILON && scrollLeft < maxScroll - SCROLL_EPSILON;

  if (maxScroll <= SCROLL_EPSILON) {
    return { activeIndex: 0, canScrollPrev: false, canScrollNext: false };
  }

  if (!canScrollNext) {
    return { activeIndex: itemCount - 1, canScrollPrev, canScrollNext: false };
  }

  let closestIndex = 0;
  let closestDistance = Math.abs(itemOffsets[0] - scrollLeft);

  for (let i = 1; i < itemCount; i++) {
    const distance = Math.abs(itemOffsets[i] - scrollLeft);
    if (distance < closestDistance) {
      closestDistance = distance;
      closestIndex = i;
    }
  }

  return {
    activeIndex: closestIndex,
    canScrollPrev,
    canScrollNext,
  };
}

export function computeScrollTargetLeft(
  targetIndex: number,
  itemOffsets: readonly number[],
  maxScrollLeft: number
): number {
  if (itemOffsets.length === 0) return 0;
  const safeIndex = clampCarouselIndex(targetIndex, itemOffsets.length);
  const rawOffset = itemOffsets[safeIndex] ?? 0;
  return Math.max(0, Math.min(rawOffset, Math.max(0, maxScrollLeft)));
}

/**
 * Returns unique deduplicated reachable scroll positions so pagination dots
 * represent actual distinct scroll pages instead of trailing duplicates.
 */
export function computeReachableScrollStops(
  itemOffsets: readonly number[],
  maxScrollLeft: number
): number[] {
  const safeMax = Math.max(0, maxScrollLeft);
  if (safeMax <= SCROLL_EPSILON || itemOffsets.length === 0) {
    return [0];
  }

  const stops: number[] = [];
  for (const raw of itemOffsets) {
    const clamped = Math.max(0, Math.min(Math.round(raw), safeMax));
    const prev = stops[stops.length - 1];
    if (prev === undefined || clamped - prev > 12) {
      stops.push(clamped);
    }
    if (safeMax - clamped <= SCROLL_EPSILON) {
      break;
    }
  }

  if (stops.length === 0) {
    stops.push(0);
  }
  const last = stops[stops.length - 1] ?? 0;
  if (safeMax - last > 12) {
    stops.push(safeMax);
  } else {
    stops[stops.length - 1] = safeMax;
  }

  return stops;
}

export function findClosestStopIndex(scrollLeft: number, stops: readonly number[]): number {
  if (stops.length <= 1) return 0;
  let bestIdx = 0;
  let bestDist = Math.abs((stops[0] ?? 0) - scrollLeft);
  for (let i = 1; i < stops.length; i += 1) {
    const dist = Math.abs((stops[i] ?? 0) - scrollLeft);
    if (dist < bestDist) {
      bestDist = dist;
      bestIdx = i;
    }
  }
  return bestIdx;
}
