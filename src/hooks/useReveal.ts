"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

export interface UseRevealOptions {
  /** Visibility threshold in [0..1] triggering reveal (default: 0.15). */
  threshold?: number;
  /** IntersectionObserver rootMargin (default: "0px 0px -10% 0px"). */
  rootMargin?: string;
  /** Whether element reveals only once (default: true). */
  once?: boolean;
  /** Disable observation and force visible immediately. */
  disabled?: boolean;
}

export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return true;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Progressive-enhancement scroll reveal hook built on IntersectionObserver.
 * Keeps content visible cleanly on SSR, reduced-motion, and browsers without IO.
 */
export function useReveal<T extends HTMLElement = HTMLDivElement>({
  threshold = 0.15,
  rootMargin = "0px 0px -10% 0px",
  once = true,
  disabled = false,
}: UseRevealOptions = {}) {
  const ref = useRef<T>(null);
  const [isVisible, setIsVisible] = useState<boolean>(disabled);

  useIsomorphicLayoutEffect(() => {
    if (disabled || prefersReducedMotion() || typeof IntersectionObserver === "undefined") {
      setIsVisible(true);
      return;
    }

    const node = ref.current;
    if (!node) return;

    const rect = node.getBoundingClientRect();
    if (rect.top < window.innerHeight * 0.96 && rect.bottom > 0) {
      setIsVisible(true);
      if (once) return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting || entry.intersectionRatio >= threshold) {
            setIsVisible(true);
            if (once) {
              observer.disconnect();
            }
          } else if (!once) {
            setIsVisible(false);
          }
        }
      },
      { threshold, rootMargin }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [disabled, once, rootMargin, threshold]);

  return { ref, isVisible } as const;
}
