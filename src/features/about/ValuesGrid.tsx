"use client";

import { Container } from "@/components/ui/Container";
import { FlashLines } from "@/components/ui/FlashLines";
import { Reveal, RevealGroup } from "@/components/ui/Reveal";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { StickerImage } from "@/components/ui/StickerImage";
import type {
  AboutContent,
  AboutPortraitAssets,
  AboutValueId,
} from "@/features/about/about.content";
import { cn } from "@/lib/utils";

interface ValuesGridProps {
  values: AboutContent["values"];
  assets: AboutPortraitAssets;
}

const VALUE_CARD_CLASSES: Record<AboutValueId, string> = {
  credible: "bg-about-bento-red text-on-brand border-transparent",
  curious: "bg-about-bento-ice text-about-bento-ink border-about-believe-border",
  "youth-first": "bg-about-bento-yellow text-about-bento-yellow-ink border-transparent",
  "no-cap": "bg-about-bento-ice text-about-bento-ink border-about-believe-border",
};

const VALUE_ICON_TILE_CLASSES: Record<AboutValueId, string> = {
  credible: "bg-brand-white text-about-bento-yellow-ink",
  curious: "bg-about-bento-tile text-about-heading",
  "youth-first": "bg-brand-white text-about-bento-yellow-ink",
  "no-cap": "bg-about-bento-tile text-about-heading",
};

const VALUE_TAG_PILL_CLASSES: Record<AboutValueId, string> = {
  credible: "bg-brand-white/18 text-on-brand",
  curious: "bg-about-bento-tile/80 text-about-heading",
  "youth-first": "bg-about-bento-yellow-ink/12 text-about-bento-yellow-ink",
  "no-cap": "bg-about-bento-tile/80 text-about-heading",
};

function ValueCardIcon({ id }: { id: AboutValueId }) {
  const shared = "h-8 w-8 shrink-0";

  switch (id) {
    case "credible":
      return (
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={shared}>
          <path
            d="M12 3L4.5 6.2V11.8C4.5 16.3 7.7 20.1 12 21.3C16.3 20.1 19.5 16.3 19.5 11.8V6.2L12 3Z"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M9 12.2L11.1 14.3L15.4 10"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "curious":
      return (
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={shared}>
          <circle cx="10.5" cy="10.5" r="6.25" stroke="currentColor" strokeWidth="1.95" />
          <path
            d="M15.2 15.2L20 20"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
        </svg>
      );
    case "youth-first":
      return (
        <svg viewBox="0 0 28 24" fill="none" aria-hidden="true" className={shared}>
          <circle cx="14" cy="7.5" r="2.75" stroke="currentColor" strokeWidth="1.85" />
          <path
            d="M9.5 18.5C9.5 15.7 11.5 13.7 14 13.7C16.5 13.7 18.5 15.7 18.5 18.5"
            stroke="currentColor"
            strokeWidth="1.85"
            strokeLinecap="round"
          />
          <circle cx="7" cy="9.5" r="2.1" stroke="currentColor" strokeWidth="1.7" />
          <path
            d="M3.5 18.5C3.5 16.3 5 14.6 7 14.6"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
          <circle cx="21" cy="9.5" r="2.1" stroke="currentColor" strokeWidth="1.7" />
          <path
            d="M24.5 18.5C24.5 16.3 23 14.6 21 14.6"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
        </svg>
      );
    case "no-cap":
      return (
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={shared}>
          <path
            d="M13.2 2.8L5.5 13.4H11.6L10.6 21.2L18.5 10.6H12.4L13.2 2.8Z"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
  }
}

/**
 * Our Values unified asymmetric bento grid (tall left blue megaphone card + balanced 2x2 value tiles)
 * across both Light and Dark themes, recolored exclusively via CSS tokens with interactive reveal & hover polish.
 */
export function ValuesGrid({ values, assets }: ValuesGridProps) {
  return (
    <section aria-label={values.title} className="pb-16 sm:pb-24">
      <Container className="max-w-[1200px]">
        <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-[0.95fr_2.05fr]">
          {/* Tall Blue Megaphone Bento Card — "Our Values" stays pure white in BOTH themes */}
          <Reveal variant="slide-left" className="h-full">
            <div className="group relative flex h-full min-h-[230px] items-end overflow-hidden rounded-[24px] bg-about-bento-blue p-6 text-about-bento-blue-ink shadow-card sm:min-h-[260px] lg:min-h-[380px] lg:p-7">
              <FlashLines className="motion-pulse-lines about-pulse-hover absolute top-12 left-44 z-20 h-11 w-11 sm:top-14 sm:left-48 lg:top-16 lg:left-48" />
              <StickerImage
                src={assets["values-megaphone"]}
                alt={values.megaphoneAlt}
                width={317}
                height={422}
                loading="lazy"
                sizes="(max-width: 1023px) 180px, 220px"
                className="about-megaphone-hover pointer-events-none absolute -bottom-px -left-px h-[205px] w-auto origin-bottom-left sm:h-[235px] lg:h-[300px]"
              />

              <div className="relative z-10 ml-auto max-w-[165px] text-left">
                <SectionTitle
                  headingId="about-values-heading"
                  title={values.title}
                  headingClassName="text-[36px] leading-[0.96] !text-about-bento-blue-ink sm:text-[42px] lg:text-[48px]"
                  underlineClassName="mt-3 h-[5px] w-20"
                />
              </div>
            </div>
          </Reveal>

          {/* Four Balanced Value Tiles (staggered reveal + icon bounce + gloss sweep) */}
          <RevealGroup staggerMs={70} className="grid grid-cols-1 gap-3.5 min-[480px]:grid-cols-2">
            {values.items.map((item) => {
              const id = item.id as AboutValueId;
              const isCredible = id === "credible";
              const isYellow = id === "youth-first";
              const showTopFlash = id === "curious" || id === "youth-first";

              return (
                <article
                  key={id}
                  className={cn(
                    "btn-shine group relative flex h-full min-h-[172px] flex-col justify-between gap-4 overflow-hidden rounded-[24px] border p-5 transition-[transform,box-shadow] duration-300 ease-[var(--ease-out)] hover:-translate-y-1.5 hover:shadow-glass motion-reduce:transition-none motion-reduce:hover:translate-y-0 sm:min-h-[186px] sm:p-6",
                    VALUE_CARD_CLASSES[id]
                  )}
                >
                  {showTopFlash && (
                    <FlashLines className="motion-pulse-lines about-pulse-hover absolute top-3.5 right-3.5 h-7 w-7" />
                  )}

                  {id === "no-cap" && (
                    <svg
                      viewBox="0 0 96 42"
                      fill="none"
                      aria-hidden="true"
                      className="pointer-events-none absolute right-2.5 bottom-2 h-8 w-20 text-about-squiggle"
                    >
                      <path
                        d="M6 34C22 10 30 34 46 16C58 2 62 28 88 14"
                        stroke="currentColor"
                        strokeWidth="6.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  )}

                  <div className="relative z-10 flex items-center gap-4">
                    <span
                      className={cn(
                        "inline-flex h-15 w-15 shrink-0 items-center justify-center rounded-[18px] shadow-card transition-transform duration-300 ease-[var(--ease-spring)] group-hover:-translate-y-0.5 group-hover:scale-110 motion-reduce:transition-none motion-reduce:group-hover:translate-y-0 motion-reduce:group-hover:scale-100",
                        VALUE_ICON_TILE_CLASSES[id]
                      )}
                    >
                      <ValueCardIcon id={id} />
                    </span>

                    <div className="min-w-0 pr-4">
                      <h3
                        className={cn(
                          "font-display text-[24px] leading-[1.08] sm:text-[27px]",
                          isCredible
                            ? "text-on-brand"
                            : isYellow
                              ? "text-about-bento-yellow-ink"
                              : "text-about-bento-ink"
                        )}
                      >
                        {item.title}
                      </h3>
                      <p
                        className={cn(
                          "mt-1 font-sans text-[14px] leading-[1.42] sm:text-[15px]",
                          isCredible
                            ? "text-on-brand/95"
                            : isYellow
                              ? "text-about-bento-yellow-ink/90"
                              : "text-about-bento-ink/85"
                        )}
                      >
                        {item.description}
                      </p>
                    </div>
                  </div>

                  {item.tag && (
                    <div className="relative z-10 flex items-center justify-between pt-1">
                      <span
                        className={cn(
                          "inline-flex items-center rounded-pill px-3 py-1 font-heading text-[11px] font-bold tracking-[0.06em] uppercase",
                          VALUE_TAG_PILL_CLASSES[id]
                        )}
                      >
                        {item.tag}
                      </span>
                    </div>
                  )}
                </article>
              );
            })}
          </RevealGroup>
        </div>
      </Container>
    </section>
  );
}
