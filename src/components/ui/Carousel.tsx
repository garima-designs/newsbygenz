"use client";

import type { ReactNode } from "react";
import { IconButton } from "@/components/ui/IconButton";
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

interface CarouselProps {
  ariaLabel: string;
  itemCount: number;
  children: ReactNode;
  controlsPlacement?: "none" | "bottom-center";
  showDots?: boolean;
  trackClassName?: string;
  className?: string;
}

export function Carousel({
  ariaLabel,
  itemCount,
  children,
  controlsPlacement = "none",
  showDots = false,
  trackClassName,
  className,
}: CarouselProps) {
  const messages = useMessages();
  const {
    trackRef,
    activeIndex,
    canScrollPrev,
    canScrollNext,
    scrollToIndex,
    scrollPrev,
    scrollNext,
    trackProps,
  } = useCarousel({ itemCount });

  const { ref: revealRef, isVisible } = useReveal<HTMLDivElement>();

  const showBottomControls = controlsPlacement === "bottom-center" && itemCount > 1;

  return (
    <div
      ref={revealRef}
      role="region"
      aria-roledescription="carousel"
      aria-label={ariaLabel}
      className={cn("relative w-full min-w-0", className)}
    >
      <div
        ref={trackRef}
        tabIndex={0}
        aria-label={`${ariaLabel} track`}
        data-reveal-group="true"
        data-revealed={isVisible ? "true" : "false"}
        {...trackProps}
        className={cn(
          "no-scrollbar flex snap-x snap-mandatory scroll-px-0 gap-4 overflow-x-auto px-0 py-2 focus:outline-none md:gap-6",
          trackClassName
        )}
      >
        {children}
      </div>

      {showBottomControls && (
        <div className="mt-6 flex items-center justify-center gap-4 md:mt-8">
          <CarouselArrowButton
            direction="prev"
            disabled={!canScrollPrev}
            onClick={scrollPrev}
            sectionLabel={ariaLabel}
            className="hidden md:[@media(hover:hover)_and_(pointer:fine)]:inline-flex"
          />

          {showDots && (
            <div
              role="tablist"
              aria-label={`${ariaLabel} slides`}
              className="flex items-center gap-1"
            >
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
                    className="inline-flex h-11 min-w-6 items-center justify-center rounded-pill px-1 md:h-8 md:min-w-4"
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        "block h-2.5 w-6 origin-center rounded-pill transition-[transform,background-color] duration-200 motion-reduce:transition-none",
                        isActive ? "scale-x-100 bg-brand-blue" : "scale-x-[0.42] bg-dot-inactive"
                      )}
                    />
                  </button>
                );
              })}
            </div>
          )}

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
  );
}
