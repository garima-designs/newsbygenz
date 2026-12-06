"use client";

import { useEffect, useState } from "react";

export const HEADER_SCROLL_ENTER_PX = 24;
export const HEADER_SCROLL_LEAVE_PX = 8;

/**
 * Hysteresis threshold computation for scrolled sticky header state.
 * Enters scrolled state above `enterThreshold` (24px) and leaves below `leaveThreshold` (8px)
 * to eliminate boundary feedback loops even when `scroll-snap` settles at ~5px.
 */
export function computeNextScrolledState(
  prevScrolled: boolean,
  scrollY: number,
  enterThreshold = HEADER_SCROLL_ENTER_PX,
  leaveThreshold = HEADER_SCROLL_LEAVE_PX
): boolean {
  if (!prevScrolled && scrollY > enterThreshold) {
    return true;
  }
  if (prevScrolled && scrollY < leaveThreshold) {
    return false;
  }
  return prevScrolled;
}

/**
 * rAF-throttled passive scroll state hook with hysteresis.
 * React only triggers a re-render when the boolean value actually changes.
 */
export function useScrolledHeader(
  enterThreshold = HEADER_SCROLL_ENTER_PX,
  leaveThreshold = HEADER_SCROLL_LEAVE_PX
): boolean {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    let frameId: number | null = null;

    function update() {
      frameId = null;
      const y = window.scrollY;
      setScrolled((prev) => computeNextScrolledState(prev, y, enterThreshold, leaveThreshold));
    }

    function onScroll() {
      if (frameId === null) {
        frameId = window.requestAnimationFrame(update);
      }
    }

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      if (frameId !== null) window.cancelAnimationFrame(frameId);
      window.removeEventListener("scroll", onScroll);
    };
  }, [enterThreshold, leaveThreshold]);

  return scrolled;
}
