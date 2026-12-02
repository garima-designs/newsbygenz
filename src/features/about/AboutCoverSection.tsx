"use client";

import Link from "next/link";
import { Container } from "@/components/ui/Container";
import { CategoryCoverIcon } from "@/features/about/AboutDecorations";
import { useReveal } from "@/hooks/useReveal";
import { useMessages } from "@/i18n/context";
import { CATEGORIES } from "@/lib/categories.config";
import { cn } from "@/lib/utils";
import type { CategorySlug } from "@/types";

const COVER_ACCENT_STYLES: Record<CategorySlug, string> = {
  politiq: "hover:border-brand-red/70 hover:shadow-[0_12px_28px_rgba(230,36,45,0.16)]",
  genz: "hover:border-brand-blue/70 hover:shadow-[0_12px_28px_rgba(41,75,159,0.18)]",
  "samajik-vibe": "hover:border-brand-yellow hover:shadow-[0_12px_28px_rgba(255,210,31,0.2)]",
  "hisaab-kitaab": "hover:border-brand-blue/70 hover:shadow-[0_12px_28px_rgba(41,75,159,0.18)]",
  hustle: "hover:border-brand-red/70 hover:shadow-[0_12px_28px_rgba(230,36,45,0.16)]",
  virasaat: "hover:border-brand-yellow hover:shadow-[0_12px_28px_rgba(255,210,31,0.2)]",
  "sports-zila": "hover:border-brand-red/70 hover:shadow-[0_12px_28px_rgba(230,36,45,0.16)]",
};

const ICON_ACCENT_CLASSES: Record<CategorySlug, string> = {
  politiq: "group-hover/card:bg-brand-red group-hover/card:text-on-brand",
  genz: "group-hover/card:bg-brand-blue group-hover/card:text-on-brand",
  "samajik-vibe": "group-hover/card:bg-brand-yellow group-hover/card:text-about-badge-text",
  "hisaab-kitaab": "group-hover/card:bg-brand-blue group-hover/card:text-on-brand",
  hustle: "group-hover/card:bg-brand-red group-hover/card:text-on-brand",
  virasaat: "group-hover/card:bg-brand-yellow group-hover/card:text-about-badge-text",
  "sports-zila": "group-hover/card:bg-brand-red group-hover/card:text-on-brand",
};

/**
 * Displays all 7 newsroom beats from `CATEGORIES` as interactive cards:
 * horizontally scrollable on mobile viewports and grid-aligned on tablet/desktop.
 */
export function AboutCoverSection() {
  const { about } = useMessages();
  const { cover } = about;
  const { ref, isRevealed, reducedMotion } = useReveal<HTMLElement>();

  return (
    <section
      ref={ref}
      aria-labelledby="about-cover-heading"
      className="border-y border-border bg-bg-elevated py-14 md:py-24"
    >
      <Container>
        <div className="mb-8 text-center md:mb-10">
          <h2
            id="about-cover-heading"
            className="font-display text-[34px] leading-[1.05] text-text sm:text-[44px]"
          >
            {cover.title}
          </h2>
          <span
            aria-hidden="true"
            className={cn(
              "mx-auto mt-3 block h-1 w-20 origin-center rounded-full bg-brand-red transition-transform duration-500 motion-reduce:transition-none",
              isRevealed ? "scale-x-100" : "scale-x-0"
            )}
          />
          <p className="mt-3 font-sans text-sm text-muted sm:text-base">{cover.subtitle}</p>
        </div>

        <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 md:mx-0 md:grid md:grid-cols-3 md:overflow-visible md:px-0 md:pb-0 lg:grid-cols-4">
          {CATEGORIES.map((category, idx) => {
            const copy = cover.categories[category.slug];
            return (
              <Link
                key={category.slug}
                href={`/${category.slug}`}
                style={{ transitionDelay: reducedMotion ? "0ms" : `${idx * 60}ms` }}
                className={cn(
                  "group/card flex min-w-[240px] shrink-0 snap-start flex-col rounded-[20px] border border-border bg-surface p-5 shadow-card transition-all duration-300 motion-reduce:transition-none md:min-w-0 dark:bg-surface-glass dark:shadow-glass",
                  "hover:-translate-y-1 motion-reduce:hover:translate-y-0",
                  COVER_ACCENT_STYLES[category.slug],
                  isRevealed ? "translate-y-0 opacity-100" : "translate-y-4 opacity-0"
                )}
              >
                <div className="flex items-center justify-between gap-3">
                  <span
                    className={cn(
                      "inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-about-badge text-about-badge-text transition-colors duration-200",
                      ICON_ACCENT_CLASSES[category.slug]
                    )}
                  >
                    <CategoryCoverIcon slug={category.slug} />
                  </span>
                  <span
                    aria-hidden="true"
                    className="font-heading text-xs font-bold tracking-wide text-muted transition-transform duration-200 group-hover/card:translate-x-1 group-hover/card:text-brand-red"
                  >
                    &rarr;
                  </span>
                </div>

                <h3 className="mt-4 font-display text-[22px] leading-[1.1] text-text">
                  {copy.label}
                </h3>
                <p className="mt-2 font-sans text-sm leading-relaxed text-muted">{copy.tagline}</p>
              </Link>
            );
          })}
        </div>
      </Container>
    </section>
  );
}
