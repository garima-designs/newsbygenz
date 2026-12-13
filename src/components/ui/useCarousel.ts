"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  clampCarouselIndex,
  computeCarouselState,
  computeScrollTargetLeft,
  type CarouselState,
} from "./carousel.utils";

interface UseCarouselOptions {
  itemCount: number;
}

export function useCarousel({ itemCount }: UseCarouselOptions) {
  const trackRef = useRef<HTMLDivElement>(null);
  const dragStateRef = useRef<{
    active: boolean;
    moved: boolean;
    startX: number;
    startScrollLeft: number;
  }>({
    active: false,
    moved: false,
    startX: 0,
    startScrollLeft: 0,
  });

  const [state, setState] = useState<CarouselState>({
    activeIndex: 0,
    canScrollPrev: false,
    canScrollNext: itemCount > 1,
  });

  const getItemOffsets = useCallback((): number[] => {
    const track = trackRef.current;
    if (!track) return [];
    const trackLeft = track.offsetLeft;
    const padLeft = parseFloat(window.getComputedStyle(track).paddingLeft || "0") || 0;
    return Array.from(track.children).map((child) => {
      const el = child as HTMLElement;
      return Math.max(0, el.offsetLeft - trackLeft - padLeft);
    });
  }, []);

  const syncFromDom = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;

    const offsets = getItemOffsets();
    const nextState = computeCarouselState({
      scrollLeft: track.scrollLeft,
      scrollWidth: track.scrollWidth,
      clientWidth: track.clientWidth,
      itemOffsets: offsets,
    });

    setState((prev) =>
      prev.activeIndex === nextState.activeIndex &&
      prev.canScrollPrev === nextState.canScrollPrev &&
      prev.canScrollNext === nextState.canScrollNext
        ? prev
        : nextState
    );
  }, [getItemOffsets]);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;

    const rafId = requestAnimationFrame(syncFromDom);

    const handleScroll = () => syncFromDom();
    track.addEventListener("scroll", handleScroll, { passive: true });

    const observer = new ResizeObserver(() => syncFromDom());
    observer.observe(track);

    return () => {
      cancelAnimationFrame(rafId);
      track.removeEventListener("scroll", handleScroll);
      observer.disconnect();
    };
  }, [syncFromDom, itemCount]);

  const scrollToIndex = useCallback(
    (index: number) => {
      const track = trackRef.current;
      if (!track || itemCount === 0) return;

      const offsets = getItemOffsets();
      const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth);
      const targetLeft = computeScrollTargetLeft(
        clampCarouselIndex(index, itemCount),
        offsets,
        maxScroll
      );

      const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      track.scrollTo({
        left: targetLeft,
        behavior: prefersReducedMotion ? "auto" : "smooth",
      });
    },
    [getItemOffsets, itemCount]
  );

  const scrollPrev = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    const step = Math.max(260, Math.round(track.clientWidth * 0.72));
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    track.scrollBy({ left: -step, behavior: prefersReducedMotion ? "auto" : "smooth" });
  }, []);

  const scrollNext = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    const step = Math.max(260, Math.round(track.clientWidth * 0.72));
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    track.scrollBy({ left: step, behavior: prefersReducedMotion ? "auto" : "smooth" });
  }, []);

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      if (event.key === "ArrowRight") {
        event.preventDefault();
        scrollNext();
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        scrollPrev();
      }
    },
    [scrollNext, scrollPrev]
  );

  const handleMouseDown = useCallback((event: React.MouseEvent<HTMLDivElement>) => {
    const track = trackRef.current;
    if (!track || event.button !== 0) return;
    dragStateRef.current = {
      active: true,
      moved: false,
      startX: event.pageX,
      startScrollLeft: track.scrollLeft,
    };
  }, []);

  const handleMouseMove = useCallback((event: React.MouseEvent<HTMLDivElement>) => {
    const track = trackRef.current;
    if (!track || !dragStateRef.current.active) return;
    const delta = event.pageX - dragStateRef.current.startX;
    if (Math.abs(delta) > 6) {
      dragStateRef.current.moved = true;
      track.scrollLeft = dragStateRef.current.startScrollLeft - delta;
    }
  }, []);

  const stopDragging = useCallback(() => {
    dragStateRef.current.active = false;
  }, []);

  const handleClickCapture = useCallback((event: React.MouseEvent<HTMLDivElement>) => {
    if (dragStateRef.current.moved) {
      event.preventDefault();
      event.stopPropagation();
      dragStateRef.current.moved = false;
    }
  }, []);

  const hasOverflow = state.canScrollPrev || state.canScrollNext;

  return {
    trackRef,
    activeIndex: state.activeIndex,
    canScrollPrev: state.canScrollPrev,
    canScrollNext: state.canScrollNext,
    hasOverflow,
    scrollToIndex,
    scrollPrev,
    scrollNext,
    trackProps: {
      onKeyDown: handleKeyDown,
      onMouseDown: handleMouseDown,
      onMouseMove: handleMouseMove,
      onMouseUp: stopDragging,
      onMouseLeave: stopDragging,
      onClickCapture: handleClickCapture,
    },
  };
}
