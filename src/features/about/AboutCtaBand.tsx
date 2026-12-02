"use client";

import { Container } from "@/components/ui/Container";
import { getPillClassName } from "@/components/ui/Pill";
import { SafeImage } from "@/components/ui/SafeImage";
import { useReveal } from "@/hooks/useReveal";
import { useMessages } from "@/i18n/context";
import { SITE_CONFIG } from "@/lib/site.config";
import { cn } from "@/lib/utils";

/**
 * Closing newsroom CTA banner featuring the tilted Khabar mic mark and action pills:
 * mailto story tip, YouTube channel follow, and Subscribe.
 */
export function AboutCtaBand() {
  const { about } = useMessages();
  const { cta } = about;
  const { ref, isRevealed } = useReveal<HTMLElement>();

  const tipHref = `mailto:${SITE_CONFIG.contactEmail}?subject=${encodeURIComponent(cta.tipSubject)}`;
  const subscribeHref = `${SITE_CONFIG.youtubeChannelUrl}?sub_confirmation=1`;

  return (
    <section ref={ref} aria-labelledby="about-cta-heading" className="bg-bg py-14 md:py-24">
      <Container>
        <div
          style={{ background: "var(--about-cta-bg)" }}
          className={cn(
            "relative overflow-hidden rounded-[28px] border border-brand-white/20 px-6 py-10 text-on-brand shadow-glass transition-all duration-500 motion-reduce:transition-none sm:px-10 sm:py-12 lg:px-14",
            isRevealed ? "translate-y-0 opacity-100" : "translate-y-5 opacity-0"
          )}
        >
          {/* Decorative yellow corner accent & subtle tilted mic emblem */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-12 -right-12 h-36 w-36 rounded-full bg-brand-yellow/25 blur-sm"
          />

          <div className="relative z-10 flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-center">
            <div className="flex items-start gap-5 sm:items-center sm:gap-7">
              <div className="flex h-16 w-16 shrink-0 -rotate-12 items-center justify-center rounded-2xl border border-brand-white/25 bg-brand-white/15 p-2.5 shadow-card backdrop-blur-xs sm:h-20 sm:w-20">
                <SafeImage
                  src={SITE_CONFIG.brandAssets.markMic}
                  alt={cta.micAlt}
                  width={64}
                  height={64}
                  loading="lazy"
                  className="h-full w-full object-contain"
                />
              </div>

              <div>
                <h2
                  id="about-cta-heading"
                  className="font-display text-[32px] leading-[1.06] text-on-brand sm:text-[42px]"
                >
                  {cta.title}
                </h2>
                <p className="mt-2.5 max-w-2xl font-sans text-sm leading-relaxed text-on-brand/90 sm:text-base">
                  {cta.subtitle}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <a
                href={tipHref}
                className={getPillClassName(
                  "neutral",
                  "md",
                  "min-h-11 font-bold hover:bg-brand-yellow hover:text-about-badge-text"
                )}
              >
                {cta.tipLabel}
              </a>
              <a
                href={SITE_CONFIG.youtubeChannelUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center justify-center rounded-pill border border-brand-white/45 bg-brand-white/10 px-5 py-2 font-heading text-sm font-semibold text-on-brand transition-colors hover:bg-brand-white/20 motion-reduce:transition-none"
              >
                {cta.followYoutubeLabel}
              </a>
              <a
                href={subscribeHref}
                target="_blank"
                rel="noopener noreferrer"
                className={getPillClassName("red", "md", "min-h-11 font-bold")}
              >
                {cta.subscribeLabel}
              </a>
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
