"use client";

import type { ReactNode } from "react";
import { IconButton } from "@/components/ui/IconButton";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { useReveal } from "@/hooks/useReveal";
import { useMessages } from "@/i18n/context";
import { formatMessage } from "@/i18n/messages";
import { cn } from "@/lib/utils";
import { useCarousel } from "./useCarousel";

interface CarouselArrowButtonProps {
  direction: "prev" | "next";
  disabled: boolean;
  onClick: () => void;
  sectionLabel: string;
  className?: string;
}

export function CarouselArrowButton({
  direction,
  disabled,
  onClick,
  sectionLabel,
  className,
}: CarouselArrowButtonProps) {
  const messages = useMessages();
  const isPrev = direction === "prev";
  return (
    <IconButton
      shape="pill"
      disabled={disabled}
      onClick={onClick}
      aria-label={`${isPrev ? messages.actions.prev : messages.actions.next} ${sectionLabel}`}
      className={cn(
        "h-11 w-11 border-border-strong bg-surface-glass disabled:cursor-not-allowed disabled:opacity-35 md:h-10 md:w-10",
        className
      )}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className="h-4 w-4"
      >
        {isPrev ? <path d="m15 18-6-6 6-6" /> : <path d="m9 18 6-6-6-6" />}
      </svg>
    </IconButton>
  );
}

interface CarouselArrowsProps {
  canScrollPrev: boolean;
  canScrollNext: boolean;
  onPrev: () => void;
  onNext: () => void;
  sectionLabel: string;
  className?: string;
}

export function CarouselArrows({
  canScrollPrev,
  canScrollNext,
  onPrev,
  onNext,
  sectionLabel,
  className,
}: CarouselArrowsProps) {
  return (
    <div
      className={cn(
        "hidden items-center gap-2 md:[@media(hover:hover)_and_(pointer:fine)]:flex",
        className
      )}
    >
      <CarouselArrowButton
        direction="prev"
        disabled={!canScrollPrev}
        onClick={onPrev}
        sectionLabel={sectionLabel}
      />
      <CarouselArrowButton
        direction="next"
        disabled={!canScrollNext}
        onClick={onNext}
        sectionLabel={sectionLabel}
      />
    </div>
  );
}

export interface CarouselHeaderConfig {
  title: string;
  subtitle?: string;
  headingId?: string;
  actionHref?: string;
  actionLabel?: string;
  rightSlot?: ReactNode;
}

interface CarouselProps {
  ariaLabel: string;
  itemCount: number;
  children: ReactNode;
  variant?: "articles" | "shows" | "originals";
  controlsPlacement?: "none" | "top-right" | "overlay" | "bottom-center";
  showDots?: boolean;
  dotColor?: "blue" | "red";
  header?: CarouselHeaderConfig;
  trackClassName?: string;
  className?: string;
}

export function Carousel({
  ariaLabel,
  itemCount,
  children,
  variant = "articles",
  controlsPlacement = "top-right",
  showDots = true,
  dotColor = "blue",
  header,
  trackClassName,
  className,
}: CarouselProps) {
  const messages = useMessages();
  const {
    trackRef,
    activeIndex,
    canScrollPrev,
    canScrollNext,
    hasOverflow,
    scrollToIndex,
    scrollPrev,
    scrollNext,
    trackProps,
  } = useCarousel({ itemCount });

  const { ref: revealRef, isVisible } = useReveal<HTMLDivElement>();

  const shouldShowControls = hasOverflow && itemCount > 1;
  const showTopRightArrows = controlsPlacement === "top-right" && shouldShowControls;
  const showOverlayArrows = controlsPlacement === "overlay" && shouldShowControls;
  const showBottomControls = controlsPlacement === "bottom-center" && shouldShowControls;
  const showStandaloneDots =
    showDots && controlsPlacement !== "bottom-center" && shouldShowControls;

  const variantTrackClass =
    variant === "shows"
      ? "kbg-carousel-track--shows"
      : variant === "originals"
        ? "kbg-carousel-track--originals"
        : undefined;

  const dotsNode = (
    <div role="tablist" aria-label={`${ariaLabel} slides`} className="flex items-center gap-1">
      {Array.from({ length: itemCount }).map((_, index) => {
        const isActive = index === activeIndex;
        return (
          <button
            key={index}
            type="button"
            role="tab"
            aria-selected={isActive}
            aria-label={formatMessage(messages.actions.goToItem, {
              index: index + 1,
              total: itemCount,
            })}
            onClick={() => scrollToIndex(index)}
            className="inline-flex h-10 min-w-6 items-center justify-center rounded-pill px-1 md:h-8 md:min-w-4"
          >
            <span
              aria-hidden="true"
              className={cn(
                "block h-2.5 w-6 origin-center rounded-pill transition-[transform,background-color] duration-200 motion-reduce:transition-none",
                isActive
                  ? dotColor === "red"
                    ? "scale-x-100 bg-brand-red"
                    : "scale-x-100 bg-brand-blue"
                  : "scale-x-[0.38] bg-dot-inactive"
              )}
            />
          </button>
        );
      })}
    </div>
  );

  return (
    <>
      {header && (
        <SectionHeader
          title={header.title}
          subtitle={header.subtitle}
          headingId={header.headingId}
          actionHref={header.actionHref}
          actionLabel={header.actionLabel}
          rightSlot={
            showTopRightArrows || header.rightSlot ? (
              <div className="flex items-center gap-3">
                {header.rightSlot}
                {showTopRightArrows && (
                  <CarouselArrows
                    canScrollPrev={canScrollPrev}
                    canScrollNext={canScrollNext}
                    onPrev={scrollPrev}
                    onNext={scrollNext}
                    sectionLabel={ariaLabel}
                  />
                )}
              </div>
            ) : undefined
          }
        />
      )}

      <div
        ref={revealRef}
        role="region"
        aria-roledescription="carousel"
        aria-label={ariaLabel}
        className={cn("relative w-full min-w-0", header && "mt-5 md:mt-7", className)}
      >
        <div
          ref={trackRef}
          tabIndex={0}
          aria-label={`${ariaLabel} track`}
          data-reveal-group="true"
          data-revealed={isVisible ? "true" : "false"}
          {...trackProps}
          className={cn(
            "no-scrollbar kbg-carousel-track snap-x snap-mandatory overflow-x-auto py-2 focus:outline-none",
            variantTrackClass,
            trackClassName
          )}
        >
          {children}
        </div>

        {showOverlayArrows && canScrollPrev && (
          <div className="absolute top-1/2 left-2 z-20 hidden -translate-y-1/2 md:[@media(hover:hover)_and_(pointer:fine)]:block">
            <CarouselArrowButton
              direction="prev"
              disabled={!canScrollPrev}
              onClick={scrollPrev}
              sectionLabel={ariaLabel}
              className="bg-surface-glass-strong text-text shadow-glass"
            />
          </div>
        )}

        {showOverlayArrows && canScrollNext && (
          <div className="absolute top-1/2 right-2 z-20 hidden -translate-y-1/2 md:[@media(hover:hover)_and_(pointer:fine)]:block">
            <CarouselArrowButton
              direction="next"
              disabled={!canScrollNext}
              onClick={scrollNext}
              sectionLabel={ariaLabel}
              className="bg-surface-glass-strong text-text shadow-glass"
            />
          </div>
        )}

        {showStandaloneDots && (
          <div className="mt-4 flex items-center justify-center md:mt-5">{dotsNode}</div>
        )}

        {showBottomControls && (
          <div className="mt-5 flex items-center justify-center gap-4 md:mt-7">
            <CarouselArrowButton
              direction="prev"
              disabled={!canScrollPrev}
              onClick={scrollPrev}
              sectionLabel={ariaLabel}
              className="hidden md:[@media(hover:hover)_and_(pointer:fine)]:inline-flex"
            />
            {showDots && dotsNode}
            <CarouselArrowButton
              direction="next"
              disabled={!canScrollNext}
              onClick={scrollNext}
              sectionLabel={ariaLabel}
              className="hidden md:[@media(hover:hover)_and_(pointer:fine)]:inline-flex"
            />
          </div>
        )}
      </div>
    </>
  );
}
