import { describe, expect, it } from "vitest";
import {
  clampCarouselIndex,
  computeCarouselState,
  computeScrollTargetLeft,
} from "@/components/ui/carousel.utils";

describe("carousel.utils", () => {
  const offsets = [0, 296, 592, 888, 1184];

  it("disables prev at start and enables next when content overflows", () => {
    const state = computeCarouselState({
      scrollLeft: 0,
      scrollWidth: 1480,
      clientWidth: 900,
      itemOffsets: offsets,
    });

    expect(state).toEqual({
      activeIndex: 0,
      canScrollPrev: false,
      canScrollNext: true,
    });
  });

  it("syncs active dot index to nearest scrolled item in the middle", () => {
    const state = computeCarouselState({
      scrollLeft: 305,
      scrollWidth: 1480,
      clientWidth: 900,
      itemOffsets: offsets,
    });

    expect(state).toEqual({
      activeIndex: 1,
      canScrollPrev: true,
      canScrollNext: true,
    });
  });

  it("disables next and activates last dot when scrolled to end", () => {
    const state = computeCarouselState({
      scrollLeft: 580,
      scrollWidth: 1480,
      clientWidth: 900,
      itemOffsets: offsets,
    });

    expect(state).toEqual({
      activeIndex: 4,
      canScrollPrev: true,
      canScrollNext: false,
    });
  });

  it("disables both prev and next when all items fit within viewport", () => {
    const state = computeCarouselState({
      scrollLeft: 0,
      scrollWidth: 800,
      clientWidth: 900,
      itemOffsets: [0, 250],
    });

    expect(state).toEqual({
      activeIndex: 0,
      canScrollPrev: false,
      canScrollNext: false,
    });
  });

  it("clamps target index and scroll target left safely", () => {
    expect(clampCarouselIndex(-2, 5)).toBe(0);
    expect(clampCarouselIndex(9, 5)).toBe(4);
    expect(clampCarouselIndex(0, 0)).toBe(0);

    expect(computeScrollTargetLeft(3, offsets, 580)).toBe(580);
    expect(computeScrollTargetLeft(1, offsets, 580)).toBe(296);
  });
});
