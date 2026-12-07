"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { clampSlideIndex, getNextSlideIndex, getPrevSlideIndex } from "./heroSlider.utils";

interface UseHeroSliderOptions {
  totalSlides: number;
  autoPlay?: boolean;
  autoPlayIntervalMs?: number;
}

export function useHeroSlider({
  totalSlides,
  autoPlay = true,
  autoPlayIntervalMs = 6000,
}: UseHeroSliderOptions) {
  const [rawIndex, setRawIndex] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const [isTabHidden, setIsTabHidden] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const activeIndex = clampSlideIndex(rawIndex, totalSlides);
  const nextIndex = getNextSlideIndex(activeIndex, totalSlides);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updatePreference = () => setPrefersReducedMotion(mediaQuery.matches);
    updatePreference();

    mediaQuery.addEventListener("change", updatePreference);
    return () => mediaQuery.removeEventListener("change", updatePreference);
  }, []);

  useEffect(() => {
    const handleVisibility = () => setIsTabHidden(document.hidden);
    handleVisibility();

    document.addEventListener("visibilitychange", handleVisibility);
    return () => document.removeEventListener("visibilitychange", handleVisibility);
  }, []);

  useEffect(() => {
    const handleResetHero = () => setRawIndex(0);
    window.addEventListener("kbg:reset-hero", handleResetHero);
    return () => window.removeEventListener("kbg:reset-hero", handleResetHero);
  }, []);

  const goTo = useCallback(
    (index: number) => {
      setRawIndex(clampSlideIndex(index, totalSlides));
    },
    [totalSlides]
  );

  const goNext = useCallback(() => {
    setRawIndex((prev) => getNextSlideIndex(prev, totalSlides));
  }, [totalSlides]);

  const goPrev = useCallback(() => {
    setRawIndex((prev) => getPrevSlideIndex(prev, totalSlides));
  }, [totalSlides]);

  const isAutoplayPaused =
    !autoPlay || isHovered || isFocused || isTabHidden || prefersReducedMotion;

  useEffect(() => {
    if (totalSlides <= 1 || isAutoplayPaused) return;

    const timer = window.setInterval(() => {
      setRawIndex((prev) => getNextSlideIndex(prev, totalSlides));
    }, autoPlayIntervalMs);

    return () => window.clearInterval(timer);
  }, [totalSlides, isAutoplayPaused, autoPlayIntervalMs]);

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLElement>) => {
      if (totalSlides <= 1) return;

      if (event.key === "ArrowRight") {
        event.preventDefault();
        goNext();
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        goPrev();
      } else if (event.key === "Home") {
        event.preventDefault();
        goTo(0);
      } else if (event.key === "End") {
        event.preventDefault();
        goTo(totalSlides - 1);
      }
    },
    [totalSlides, goNext, goPrev, goTo]
  );

  const handleTouchStart = useCallback((event: React.TouchEvent<HTMLElement>) => {
    const touch = event.touches[0];
    if (!touch) return;
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  }, []);

  const handleTouchEnd = useCallback(
    (event: React.TouchEvent<HTMLElement>) => {
      const start = touchStartRef.current;
      touchStartRef.current = null;
      if (!start || totalSlides <= 1) return;

      const touch = event.changedTouches[0];
      if (!touch) return;

      const deltaX = touch.clientX - start.x;
      const deltaY = touch.clientY - start.y;
      if (Math.abs(deltaX) > 40 && Math.abs(deltaX) > Math.abs(deltaY)) {
        if (deltaX < 0) {
          goNext();
        } else {
          goPrev();
        }
      }
    },
    [totalSlides, goNext, goPrev]
  );

  return {
    activeIndex,
    nextIndex,
    prefersReducedMotion,
    goTo,
    goNext,
    goPrev,
    containerProps: {
      onMouseEnter: () => setIsHovered(true),
      onMouseLeave: () => setIsHovered(false),
      onFocusCapture: () => setIsFocused(true),
      onBlurCapture: (event: React.FocusEvent<HTMLElement>) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          setIsFocused(false);
        }
      },
      onKeyDown: handleKeyDown,
      onTouchStart: handleTouchStart,
      onTouchEnd: handleTouchEnd,
    },
  };
}
