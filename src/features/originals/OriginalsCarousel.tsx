"use client";

import { ScreenSection } from "@/components/layout/ScreenSection";
import { CarouselArrowButton } from "@/components/ui/Carousel";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { useCarousel } from "@/components/ui/useCarousel";
import { useReveal } from "@/hooks/useReveal";
import { useLocale, useMessages } from "@/i18n/context";
import { formatMessage } from "@/i18n/messages";
import { SITE_CONFIG } from "@/lib/site.config";
import { cn } from "@/lib/utils";
import type { Video } from "@/types";
import { VideoCard } from "./VideoCard";

interface OriginalsCarouselProps {
  id: string;
  title: string;
  subtitle: string;
  videos: readonly Video[];
  tone?: "base" | "elevated";
}

function WatchOnYouTubeCta({ label }: { label: string }) {
  return (
    <a
      href={SITE_CONFIG.youtubeChannelUrl}
      target="_blank"
      rel="noopener noreferrer"
      className="btn-press btn-shine inline-flex min-h-11 items-center gap-2.5 rounded-pill bg-pill-red-bg px-5 py-2.5 font-heading text-sm font-bold text-pill-red-text shadow-card transition-opacity hover:opacity-95 md:min-h-10"
    >
      <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="h-4 w-4 shrink-0">
        <path d="M8 5.14v14l11-7-11-7Z" />
      </svg>
      <span>{label}</span>
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className="h-4 w-4 shrink-0"
      >
        <path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
      </svg>
    </a>
  );
}

export function OriginalsCarousel({
  id,
  title,
  subtitle,
  videos,
  tone = "elevated",
}: OriginalsCarouselProps) {
  const { locale } = useLocale();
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
  } = useCarousel({ itemCount: videos.length });
  const { ref: revealRef, isVisible } = useReveal<HTMLDivElement>();

  const headingId = `${id}-heading`;

  if (videos.length === 0) {
    return (
      <ScreenSection id={id} ariaLabelledBy={headingId} tone={tone} inverted>
        <SectionHeader
          title={title}
          subtitle={subtitle}
          headingId={headingId}
          rightSlot={<WatchOnYouTubeCta label={messages.actions.watchOnYoutube} />}
        />
        <div className="mt-7 rounded-2xl border border-on-brand/15 bg-on-brand/5 px-6 py-10 text-center text-sm text-on-brand/75">
          {locale === "hi"
            ? "नए ओरिजिनल वीडियो और एक्सप्लेनर जल्द प्रकाशित होंगे।"
            : "New Originals videos and deep-dive explainers will appear here soon."}
        </div>
      </ScreenSection>
    );
  }

  return (
    <ScreenSection id={id} ariaLabelledBy={headingId} tone={tone} inverted>
      <SectionHeader
        title={title}
        subtitle={subtitle}
        headingId={headingId}
        rightSlot={<WatchOnYouTubeCta label={messages.actions.watchOnYoutube} />}
      />

      <div
        ref={revealRef}
        role="region"
        aria-roledescription="carousel"
        aria-label={title}
        className="relative mt-7 w-full min-w-0 md:mt-10"
      >
        <div
          ref={trackRef}
          tabIndex={0}
          aria-label={`${title} videos`}
          data-reveal-group="true"
          data-revealed={isVisible ? "true" : "false"}
          {...trackProps}
          className="no-scrollbar flex snap-x snap-mandatory scroll-px-0 gap-4 overflow-x-auto px-0 py-2 focus:outline-none md:gap-6"
        >
          {videos.map((video) => (
            <VideoCard key={video.id} video={video} />
          ))}
        </div>

        {/* Left/Right Overlay Arrows on Desktop Mouse Devices */}
        {canScrollPrev && (
          <div className="absolute top-1/2 left-2 z-20 hidden -translate-y-1/2 md:[@media(hover:hover)_and_(pointer:fine)]:block">
            <CarouselArrowButton
              direction="prev"
              disabled={!canScrollPrev}
              onClick={scrollPrev}
              sectionLabel={title}
              className="bg-surface-glass-strong text-text shadow-glass"
            />
          </div>
        )}
        {canScrollNext && (
          <div className="absolute top-1/2 right-2 z-20 hidden -translate-y-1/2 md:[@media(hover:hover)_and_(pointer:fine)]:block">
            <CarouselArrowButton
              direction="next"
              disabled={!canScrollNext}
              onClick={scrollNext}
              sectionLabel={title}
              className="bg-surface-glass-strong text-text shadow-glass"
            />
          </div>
        )}

        {/* Red Pill-Style Dots */}
        {videos.length > 1 && (
          <div
            role="tablist"
            aria-label={`${title} slides`}
            className="mt-6 flex items-center justify-center gap-1 md:mt-8"
          >
            {videos.map((video, index) => {
              const isActive = index === activeIndex;
              return (
                <button
                  key={video.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-label={formatMessage(messages.actions.goToVideo, {
                    index: index + 1,
                    total: videos.length,
                  })}
                  onClick={() => scrollToIndex(index)}
                  className="inline-flex h-11 min-w-6 items-center justify-center rounded-pill px-1 md:h-8 md:min-w-4"
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      "block h-2.5 rounded-pill transition-all duration-200 motion-reduce:transition-none",
                      isActive ? "w-7 bg-brand-red" : "w-2.5 bg-dot-inactive"
                    )}
                  />
                </button>
              );
            })}
          </div>
        )}
      </div>
    </ScreenSection>
  );
}
