"use client";

import { SafeImage } from "@/components/ui/SafeImage";
import { useLocale } from "@/i18n/context";
import { localized } from "@/i18n/localized";
import type { Video } from "@/types";

interface VideoCardProps {
  video: Video;
}

export function VideoCard({ video }: VideoCardProps) {
  const { locale } = useLocale();
  const localizedVideo = localized(video, locale);

  return (
    <a
      href={video.youtubeUrl}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={localizedVideo.title}
      className="group relative aspect-[3/2] w-[88vw] shrink-0 snap-start overflow-hidden rounded-[var(--radius-card)] border border-border bg-surface shadow-card transition-[transform,box-shadow] duration-300 ease-[var(--ease-out)] hover:-translate-y-1 hover:shadow-glass active:scale-[0.98] motion-reduce:transition-none motion-reduce:hover:translate-y-0 motion-reduce:active:scale-100 sm:w-[460px] lg:w-[560px]"
    >
      <SafeImage
        src={video.thumbnail}
        alt={localizedVideo.title}
        fill
        loading="lazy"
        placeholder={video.blurDataURL ? "blur" : undefined}
        blurDataURL={video.blurDataURL}
        sizes="(max-width: 640px) 82vw, (max-width: 1024px) 460px, 560px"
        className="object-cover transition-transform duration-300 ease-[var(--ease-out)] group-hover:scale-[1.06] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
      />

      {/* Bottom dark vignette + subtle hover darkening scrim */}
      <div
        aria-hidden="true"
        className="absolute inset-0 z-10"
        style={{ backgroundImage: "var(--video-overlay-bottom)" }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10 bg-bg/25 opacity-0 transition-opacity duration-300 group-hover:opacity-100 motion-reduce:hidden"
      />

      {/* Top-right circular play icon with hover pulse & scale */}
      <span
        aria-hidden="true"
        className="absolute top-4 right-4 z-20 inline-flex h-11 w-11 items-center justify-center rounded-full border-2 border-brand-white/90 bg-bg/35 text-on-brand backdrop-blur-sm transition-transform duration-300 ease-[var(--ease-spring)] group-hover:scale-110 group-hover:bg-brand-red motion-reduce:transition-none motion-reduce:group-hover:scale-100"
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-full border border-brand-white/60 opacity-0 group-hover:animate-ping motion-reduce:hidden"
        />
        <svg viewBox="0 0 24 24" fill="currentColor" className="ml-0.5 h-5 w-5">
          <path d="M8 5.14v14l11-7-11-7Z" />
        </svg>
      </span>

      {/* Bottom-left tag pill + title with red vertical bar */}
      <div className="relative z-20 flex h-full flex-col justify-end p-5 md:p-6">
        <div className="mb-3 flex items-center gap-2 transition-transform duration-300 ease-[var(--ease-out)] group-hover:-translate-y-1 motion-reduce:transition-none motion-reduce:group-hover:translate-y-0">
          <span className="rounded-md bg-pill-red-bg px-3 py-1 font-heading text-[11px] font-bold tracking-[0.06em] text-pill-red-text uppercase">
            {localizedVideo.tag}
          </span>
          {video.durationLabel && (
            <span className="text-meta rounded-pill bg-bg/70 px-2.5 py-0.5 text-on-brand backdrop-blur-sm">
              {video.durationLabel}
            </span>
          )}
        </div>

        <h3 className="line-clamp-2 border-l-4 border-brand-red pl-3.5 font-heading text-lg leading-snug font-bold text-on-brand md:text-[22px]">
          {localizedVideo.title}
        </h3>
      </div>
    </a>
  );
}
