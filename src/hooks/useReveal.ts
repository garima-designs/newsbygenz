"use client";

import { useEffect, useState } from "react";

/**
 * Tracks the user's `prefers-reduced-motion: reduce` setting safely across SSR & client.
 */
export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return;
    }
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduced(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);

  return reduced;
}

export interface UseRevealOptions {
  threshold?: number;
  rootMargin?: string;
}

/**
 * One-shot IntersectionObserver hook for scroll-reveal entrances.
 * Uses a callback ref so it attaches cleanly on mount and passes React Compiler ref lint rules.
 * Resolves immediately when `prefers-reduced-motion` is enabled or IntersectionObserver is unavailable.
 */
export function useReveal<T extends HTMLElement = HTMLDivElement>({
  threshold = 0.14,
  rootMargin = "0px 0px -36px 0px",
}: UseRevealOptions = {}) {
  const [node, setNode] = useState<T | null>(null);
  const reducedMotion = usePrefersReducedMotion();
  const [hasIntersected, setHasIntersected] = useState(false);

  useEffect(() => {
    if (reducedMotion || hasIntersected || !node) return;

    if (typeof IntersectionObserver === "undefined") {
      const frame = requestAnimationFrame(() => setHasIntersected(true));
      return () => cancelAnimationFrame(frame);
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setHasIntersected(true);
            observer.disconnect();
            break;
          }
        }
      },
      { threshold, rootMargin }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [hasIntersected, node, reducedMotion, rootMargin, threshold]);

  return {
    ref: setNode,
    isRevealed: reducedMotion || hasIntersected,
    reducedMotion,
  };
}
