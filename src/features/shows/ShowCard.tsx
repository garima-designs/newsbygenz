"use client";

import Link from "next/link";
import { SafeImage } from "@/components/ui/SafeImage";
import { ShowPosterArt } from "@/features/shows/ShowPosterArt";
import { useLocale, useMessages } from "@/i18n/context";
import { localized } from "@/i18n/localized";
import { isAllowedImageSrc } from "@/lib/imageAllowlist";
import { cn } from "@/lib/utils";
import type { Show } from "@/types";

interface ShowCardProps {
  show: Show;
  showDescription?: boolean;
}

export function ShowCard({ show, showDescription = false }: ShowCardProps) {
  const { locale } = useLocale();
  const messages = useMessages();
  const localizedShow = localized(show, locale);
  const localizedDesc =
    locale === "hi" && show.descriptionHi?.trim()
      ? show.descriptionHi.trim()
      : show.description?.trim() || "";
  const rawLink = show.link?.trim() ?? "";
  const isInternalLink = rawLink.startsWith("/") && !rawLink.startsWith("//");
  const isExternalLink = /^https?:\/\//i.test(rawLink);
  const hasCoverImage = isAllowedImageSrc(show.coverImage);
  const suppressOverlayTitle = hasCoverImage && Boolean(show.hasEmbeddedTitle);

  return (
    <article
      className="group relative aspect-[4/7] w-full min-w-0 overflow-hidden rounded-[22px] border border-border shadow-card transition-[border-color,box-shadow] duration-200 ease-[var(--ease-out)] hover:border-border-strong hover:shadow-glass motion-reduce:transition-none"
      style={{ backgroundImage: `var(--${show.gradient})` }}
    >
      {hasCoverImage ? (
        <SafeImage
          src={show.coverImage}
          alt={localizedShow.title}
          fill
          loading="lazy"
          placeholder={show.blurDataURL ? "blur" : undefined}
          blurDataURL={show.blurDataURL}
          sizes="(max-width: 640px) 58vw, (max-width: 1024px) 240px, 232px"
          className="object-cover opacity-100"
        />
      ) : (
        <ShowPosterArt variant={show.themeVariant} />
      )}

      {/* Bottom dark vignette + subtle hover brightness shade */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10 transition-opacity duration-200 group-hover:opacity-90 motion-reduce:transition-none"
        style={{ backgroundImage: "var(--show-overlay-bottom)" }}
      />

      {/* Top Series Badge */}
      <div className="pointer-events-none absolute top-3.5 right-3.5 left-3.5 z-20 flex items-center justify-between gap-2">
        <span className="inline-flex items-center rounded-pill border border-brand-white/25 bg-black/35 px-2.5 py-0.5 text-[10px] font-bold tracking-[0.07em] text-brand-white uppercase backdrop-blur-sm">
          {messages.shows.seriesFormat}
        </span>
      </div>

      <div className="relative z-20 flex h-full items-end justify-between gap-2 p-4 sm:p-5">
        <div className="min-w-0 flex-1 space-y-1.5">
          <h3
            className={cn(
              suppressOverlayTitle
                ? "sr-only"
                : cn(
                    "py-[0.08em] font-heading text-lg font-bold text-brand-white transition-colors duration-200 sm:text-xl",
                    locale === "hi" ? "leading-[1.28]" : "leading-[1.15]"
                  )
            )}
          >
            {localizedShow.title}
          </h3>
          {!suppressOverlayTitle && showDescription && localizedDesc && (
            <p
              className={cn(
                "line-clamp-2 text-xs text-brand-white/90",
                locale === "hi" ? "leading-[1.5]" : "leading-[1.4]"
              )}
            >
              {localizedDesc}
            </p>
          )}
        </div>
        {(isInternalLink || isExternalLink) && (
          <span
            aria-hidden="true"
            className="shrink-0 text-base font-bold text-brand-yellow transition-transform duration-200 ease-[var(--ease-out)] group-hover:translate-x-[3px] motion-reduce:transition-none motion-reduce:group-hover:translate-x-0"
          >
            →
          </span>
        )}
      </div>

      {isInternalLink && (
        <Link
          href={rawLink}
          aria-label={localizedShow.title}
          className="absolute inset-0 z-20 rounded-[22px] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        />
      )}
      {isExternalLink && (
        <a
          href={rawLink}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={localizedShow.title}
          className="absolute inset-0 z-20 rounded-[22px] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        />
      )}
    </article>
  );
}
