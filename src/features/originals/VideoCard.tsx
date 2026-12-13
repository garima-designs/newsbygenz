"use client";

import { useEffect, useRef, useState } from "react";
import { SafeImage } from "@/components/ui/SafeImage";
import { useLocale } from "@/i18n/context";
import { localized } from "@/i18n/localized";
import { normalizeYouTubeVideoInput } from "@/lib/youtube";
import type { Video } from "@/types";

interface VideoCardProps {
  video: Video;
}

export function VideoCard({ video }: VideoCardProps) {
  const { locale } = useLocale();
  const localizedVideo = localized(video, locale);
  const yt = normalizeYouTubeVideoInput(video.youtubeUrl);
  const [useHqFallback, setUseHqFallback] = useState(false);
  const explicitThumb = video.thumbnail?.trim() ?? "";
  const isDefaultYtThumb = Boolean(
    yt.videoId &&
    (!explicitThumb ||
      /^https:\/\/i\.ytimg\.com\/vi\/[^/]+\/(hqdefault|mqdefault|default|sddefault)\.jpg$/i.test(
        explicitThumb
      ))
  );
  const resolvedThumbnail =
    isDefaultYtThumb && !useHqFallback && yt.videoId
      ? `https://i.ytimg.com/vi/${yt.videoId}/maxresdefault.jpg`
      : explicitThumb || yt.thumbnailUrl || "/brand/logo-app-icon.png";
  const [playerOpen, setPlayerOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!playerOpen) return;
    closeRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        setPlayerOpen(false);
        triggerRef.current?.focus();
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [playerOpen]);

  function handleCardClick() {
    if (yt.videoId) {
      setPlayerOpen(true);
      return;
    }
    if (/^https?:\/\//i.test(video.youtubeUrl)) {
      window.open(video.youtubeUrl, "_blank", "noopener,noreferrer");
    }
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={handleCardClick}
        aria-label={
          locale === "hi"
            ? `${localizedVideo.title} वीडियो चलाएं`
            : `Play video: ${localizedVideo.title}`
        }
        className="card-interactive group relative aspect-[3/2] w-full min-w-0 overflow-hidden rounded-[var(--radius-showcase)] border border-border bg-surface text-left shadow-card"
      >
        <SafeImage
          src={resolvedThumbnail}
          alt={localizedVideo.title}
          fill
          loading="lazy"
          placeholder={video.blurDataURL ? "blur" : undefined}
          blurDataURL={video.blurDataURL}
          sizes="(max-width: 640px) 88vw, (max-width: 1024px) 460px, 540px"
          onError={() => {
            if (!useHqFallback && yt.videoId) {
              setUseHqFallback(true);
            }
          }}
          className="card-interactive-img object-cover"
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
          className="absolute top-3.5 right-3.5 z-20 inline-flex h-10 w-10 items-center justify-center rounded-full border-2 border-brand-white/90 bg-brand-navy/45 text-brand-white backdrop-blur-sm transition-transform duration-300 ease-[var(--ease-spring)] group-hover:scale-110 group-hover:bg-brand-red motion-reduce:transition-none motion-reduce:group-hover:scale-100 sm:top-4 sm:right-4 sm:h-12 sm:w-12"
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-full border border-brand-white/60 opacity-0 group-hover:animate-ping motion-reduce:hidden"
          />
          <svg viewBox="0 0 24 24" fill="currentColor" className="ml-0.5 h-4 w-4 sm:h-5 sm:w-5">
            <path d="M8 5.14v14l11-7-11-7Z" />
          </svg>
        </span>

        {/* Bottom-left tag pill + title with red vertical bar */}
        <span className="relative z-20 flex h-full flex-col justify-end p-4 sm:p-5 md:p-6">
          <span className="mb-2 flex items-center gap-2 transition-transform duration-300 ease-[var(--ease-out)] group-hover:-translate-y-1 motion-reduce:transition-none motion-reduce:group-hover:translate-y-0 sm:mb-3">
            <span
              className={`rounded-md bg-pill-red-bg px-2.5 py-1 font-heading text-[11px] font-bold tracking-[0.06em] text-pill-red-text sm:px-3 ${
                /[\u0900-\u097F]/.test(localizedVideo.tag) ? "normal-case" : "uppercase"
              }`}
            >
              {localizedVideo.tag}
            </span>
            {video.durationLabel && (
              <span className="text-meta rounded-pill bg-brand-navy/70 px-2.5 py-0.5 text-brand-white backdrop-blur-sm">
                {video.durationLabel}
              </span>
            )}
          </span>

          <span
            className={`border-l-4 border-brand-red py-[0.06em] pl-3 font-heading text-[19px] font-bold text-brand-white sm:pl-3.5 sm:text-[24px] lg:text-[26px] ${
              locale === "hi" || /[\u0900-\u097F]/.test(localizedVideo.title)
                ? "leading-[1.45]"
                : "leading-[1.2]"
            }`}
          >
            {localizedVideo.title}
          </span>
        </span>
      </button>

      {/* Lazy-mounted YouTube embed facade modal (zero iframes mounted until click) */}
      {playerOpen && yt.videoId && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={localizedVideo.title}
          className="fixed inset-0 z-[70] flex items-center justify-center bg-bg/85 p-4 backdrop-blur-md"
          onClick={() => {
            setPlayerOpen(false);
            triggerRef.current?.focus();
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-4xl overflow-hidden rounded-[var(--radius-card)] border border-border bg-surface shadow-glass"
          >
            <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
              <p className="font-heading text-sm font-bold text-text md:text-base">
                {localizedVideo.title}
              </p>
              <div className="flex items-center gap-2">
                <a
                  href={yt.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-pill border border-border px-3 py-1 text-xs font-semibold text-muted hover:text-text"
                >
                  YouTube ↗
                </a>
                <button
                  ref={closeRef}
                  type="button"
                  onClick={() => {
                    setPlayerOpen(false);
                    triggerRef.current?.focus();
                  }}
                  aria-label="Close video player"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-[var(--radius-control)] border border-border text-text hover:bg-surface-muted"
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
                    <path d="M18 6 6 18M6 6l12 12" />
                  </svg>
                </button>
              </div>
            </div>
            <div className="relative aspect-video w-full bg-brand-navy">
              <iframe
                src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(yt.videoId)}?autoplay=1&rel=0`}
                title={localizedVideo.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="absolute inset-0 h-full w-full border-0"
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
