"use client";

import Link from "next/link";
import { useSiteSettings } from "@/components/providers/SiteSettingsContext";
import { SectionShell } from "@/components/layout/SectionShell";
import { Carousel } from "@/components/ui/Carousel";
import { useMessages } from "@/i18n/context";
import type { Video } from "@/types";
import { VideoCard } from "./VideoCard";

interface OriginalsCarouselProps {
  id: string;
  title: string;
  subtitle: string;
  videos: readonly Video[];
  tone?: "base" | "elevated";
}

function WatchOnYouTubeCta({ href, label }: { href: string; label: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="btn-press btn-shine inline-flex h-11 min-h-11 items-center gap-2.5 rounded-pill bg-pill-red-bg px-5 py-2.5 font-heading text-sm font-bold text-pill-red-text shadow-card transition-opacity hover:opacity-95"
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

export function OriginalsCarousel({ id, title, subtitle, videos }: OriginalsCarouselProps) {
  const messages = useMessages();
  const { settings } = useSiteSettings();
  const youtubeChannelUrl = settings.socialLinks.youtube?.trim() || "";
  const validYoutubeChannelUrl = /^https?:\/\//i.test(youtubeChannelUrl) ? youtubeChannelUrl : "";

  if (videos.length === 0) {
    return null;
  }

  const headingId = `${id}-heading`;

  return (
    <SectionShell id={id} variant="inverted">
      <Carousel
        ariaLabel={title}
        itemCount={videos.length}
        variant="originals"
        controlsPlacement="overlay"
        showDots
        dotColor="red"
        header={{
          title,
          subtitle,
          headingId,
          dividerTone: "red",
          rightSlot: validYoutubeChannelUrl ? (
            <WatchOnYouTubeCta
              href={validYoutubeChannelUrl}
              label={messages.actions.watchOnYoutube}
            />
          ) : (
            <Link
              href="/originals"
              className="btn-press btn-shine inline-flex h-11 min-h-11 items-center gap-2 rounded-pill bg-pill-red-bg px-5 py-2.5 font-heading text-sm font-bold text-pill-red-text shadow-card transition-opacity hover:opacity-95"
            >
              <span>{messages.actions.exploreOriginals}</span>
              <span aria-hidden="true">→</span>
            </Link>
          ),
        }}
      >
        {videos.map((video) => (
          <VideoCard key={video.id} video={video} />
        ))}
      </Carousel>
    </SectionShell>
  );
}
