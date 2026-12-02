"use client";

import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { Container } from "@/components/ui/Container";
import { AboutCountersSection } from "@/features/about/AboutCountersSection";
import { AboutCoverSection } from "@/features/about/AboutCoverSection";
import { AboutCtaBand } from "@/features/about/AboutCtaBand";
import {
  DEFAULT_ABOUT_PORTRAIT_ASSETS,
  FramedPersonPortrait,
  ValueIcon,
  type AboutPortraitAssets,
  type ValueIconId,
} from "@/features/about/AboutDecorations";
import { AboutMarquee } from "@/features/about/AboutMarquee";
import { AboutWorkflowSection } from "@/features/about/AboutWorkflowSection";
import { useReveal } from "@/hooks/useReveal";
import { useMessages } from "@/i18n/context";
import { cn } from "@/lib/utils";

const VALUE_ACCENT_BG: Record<ValueIconId, string> = {
  credible: "bg-brand-blue",
  curious: "bg-brand-red",
  "youth-first": "bg-brand-yellow",
  "no-cap": "bg-brand-red",
};

interface StatementCardProps {
  headingId: string;
  title: string;
  body: string;
  imageSrc: string;
  imageAlt: string;
  imageWidth: number;
  imageHeight: number;
  variant: "compact" | "wide";
  revealed: boolean;
  delayMs: number;
}

function StatementCard({
  headingId,
  title,
  body,
  imageSrc,
  imageAlt,
  imageWidth,
  imageHeight,
  variant,
  revealed,
  delayMs,
}: StatementCardProps) {
  const isWide = variant === "wide";

  return (
    <article
      aria-labelledby={headingId}
      style={{ transitionDelay: `${delayMs}ms` }}
      className={cn(
        "group relative overflow-hidden rounded-[24px] border border-border bg-surface px-6 py-6 shadow-card backdrop-blur-glass transition-all duration-300 motion-reduce:transition-none sm:px-7 sm:py-7 dark:bg-surface-glass dark:shadow-glass",
        "hover:-translate-y-1.5 hover:rotate-[0.35deg] hover:border-brand-red/60 hover:shadow-[0_14px_34px_rgba(230,36,45,0.18)] motion-reduce:hover:translate-y-0 motion-reduce:hover:rotate-0",
        "flex flex-col items-start gap-5 sm:flex-row sm:items-center",
        isWide && "sm:gap-8 sm:px-9",
        revealed ? "translate-y-0 opacity-100" : "translate-y-5 opacity-0"
      )}
    >
      {/* Subtle diagonal glass sheen */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{ backgroundImage: "var(--about-card-sheen)" }}
      />

      <FramedPersonPortrait
        src={imageSrc}
        alt={imageAlt}
        width={imageWidth}
        height={imageHeight}
        variant={variant}
      />

      <div className="relative z-10 min-w-0 flex-1">
        <h2
          id={headingId}
          className={cn(
            "font-display leading-[1.08] text-text",
            isWide ? "text-[28px] sm:text-[32px]" : "text-[26px] sm:text-[30px]"
          )}
        >
          {title}
        </h2>
        <span
          aria-hidden="true"
          className={cn(
            "mt-2.5 mb-3.5 block h-1 w-12 origin-left rounded-full bg-brand-red transition-transform duration-500 motion-reduce:transition-none",
            revealed ? "scale-x-100" : "scale-x-0"
          )}
        />
        <p
          className={cn(
            "font-sans text-[15px] leading-[1.6] text-text/90 sm:text-[15.5px]",
            isWide && "max-w-3xl"
          )}
        >
          {body}
        </p>
      </div>
    </article>
  );
}

/** Slim top breadcrumb band placed cleanly above the navy About banner. */
export function AboutBreadcrumbBar() {
  const { about } = useMessages();

  return (
    <div className="border-b border-border bg-bg">
      <Container className="py-2">
        <Breadcrumbs items={[{ label: about.breadcrumb }]} className="mb-0 border-b-0 pb-0" />
      </Container>
    </div>
  );
}

interface AboutPageViewProps {
  portraitAssets?: AboutPortraitAssets;
}

/**
 * Interactive About Us body sections:
 * Who We Are -> Khabar in Numbers -> Marquee -> Philosophy Cards -> What We Cover ->
 * How We Work -> Our Values -> Closing CTA Band.
 */
export function AboutPageView({
  portraitAssets = DEFAULT_ABOUT_PORTRAIT_ASSETS,
}: AboutPageViewProps) {
  const { about } = useMessages();
  const { whoWeAre, cards, values } = about;

  const { ref: whoRef, isRevealed: whoRevealed } = useReveal<HTMLElement>();
  const {
    ref: cardsRef,
    isRevealed: cardsRevealed,
    reducedMotion: cardsReducedMotion,
  } = useReveal<HTMLElement>();
  const {
    ref: valuesRef,
    isRevealed: valuesRevealed,
    reducedMotion: valuesReducedMotion,
  } = useReveal<HTMLElement>();

  return (
    <div className="bg-bg text-text">
      {/* 1. Who We Are? */}
      <section ref={whoRef} aria-labelledby="about-who-heading" className="py-14 md:py-24">
        <Container>
          <div
            className={cn(
              "grid items-center gap-10 transition-all duration-500 motion-reduce:transition-none lg:grid-cols-[0.95fr_1.05fr] lg:gap-14",
              whoRevealed ? "translate-y-0 opacity-100" : "translate-y-4 opacity-0"
            )}
          >
            <div>
              <span className="inline-flex items-center rounded-pill bg-about-badge px-4 py-1 font-heading text-xs font-bold tracking-wider text-about-badge-text uppercase">
                {whoWeAre.badge}
              </span>
              <h2
                id="about-who-heading"
                className="mt-3.5 font-display text-[38px] leading-[1.05] text-text sm:text-[46px] lg:text-[54px]"
              >
                {whoWeAre.title}
              </h2>
              <span
                aria-hidden="true"
                className={cn(
                  "mt-3 mb-5 block h-1 w-16 origin-left rounded-full bg-brand-red transition-transform duration-500 motion-reduce:transition-none",
                  whoRevealed ? "scale-x-100" : "scale-x-0"
                )}
              />
              <div className="space-y-4 font-sans text-[15.5px] leading-[1.65] text-text/90 sm:text-[17px]">
                {whoWeAre.paragraphs.map((paragraph, idx) => (
                  <p key={idx}>{paragraph}</p>
                ))}
              </div>
            </div>

            <div className="flex justify-center">
              <FramedPersonPortrait
                src={portraitAssets["group-four"]}
                alt={whoWeAre.imageAlt}
                width={372}
                height={232}
                variant="group"
              />
            </div>
          </div>
        </Container>
      </section>

      {/* 2. Khabar in Numbers */}
      <AboutCountersSection />

      {/* 3. Marquee Ticker */}
      <AboutMarquee />

      {/* 4. Three Editorial Statement Cards */}
      <section ref={cardsRef} aria-label={about.breadcrumb} className="bg-bg py-14 md:py-24">
        <Container>
          <div className="grid gap-6 md:grid-cols-2">
            <StatementCard
              headingId="about-believe-heading"
              title={cards.believe.title}
              body={cards.believe.body}
              imageSrc={portraitAssets["person-mic"]}
              imageAlt={cards.believe.imageAlt}
              imageWidth={124}
              imageHeight={172}
              variant="compact"
              revealed={cardsRevealed}
              delayMs={0}
            />
            <StatementCard
              headingId="about-mission-heading"
              title={cards.mission.title}
              body={cards.mission.body}
              imageSrc={portraitAssets["person-notebook"]}
              imageAlt={cards.mission.imageAlt}
              imageWidth={132}
              imageHeight={172}
              variant="compact"
              revealed={cardsRevealed}
              delayMs={cardsReducedMotion ? 0 : 80}
            />
          </div>

          <div className="mt-6">
            <StatementCard
              headingId="about-promise-heading"
              title={cards.promise.title}
              body={cards.promise.body}
              imageSrc={portraitAssets["person-camera"]}
              imageAlt={cards.promise.imageAlt}
              imageWidth={170}
              imageHeight={138}
              variant="wide"
              revealed={cardsRevealed}
              delayMs={cardsReducedMotion ? 0 : 160}
            />
          </div>
        </Container>
      </section>

      {/* 5. What We Cover */}
      <AboutCoverSection />

      {/* 6. How We Work */}
      <AboutWorkflowSection />

      {/* 7. Our Values */}
      <section
        ref={valuesRef}
        aria-labelledby="about-values-heading"
        className="border-t border-border bg-bg-elevated py-14 md:py-24"
      >
        <Container>
          <div className="mb-10 flex items-center justify-center gap-4 sm:gap-6">
            <span
              aria-hidden="true"
              className={cn(
                "h-[3px] w-12 origin-right rounded-full bg-gradient-to-l from-brand-red to-transparent transition-transform duration-500 motion-reduce:transition-none sm:w-28",
                valuesRevealed ? "scale-x-100" : "scale-x-0"
              )}
            />
            <h2
              id="about-values-heading"
              className="shrink-0 text-center font-display text-[34px] leading-[1.05] text-text sm:text-[44px]"
            >
              {values.title}
            </h2>
            <span
              aria-hidden="true"
              className={cn(
                "h-[3px] w-12 origin-left rounded-full bg-gradient-to-r from-brand-red to-transparent transition-transform duration-500 motion-reduce:transition-none sm:w-28",
                valuesRevealed ? "scale-x-100" : "scale-x-0"
              )}
            />
          </div>

          <div className="grid grid-cols-2 gap-4 sm:gap-5 lg:grid-cols-4">
            {values.items.map((item, idx) => {
              const iconId = item.id as ValueIconId;
              return (
                <article
                  key={item.id}
                  style={{ transitionDelay: valuesReducedMotion ? "0ms" : `${idx * 80}ms` }}
                  className={cn(
                    "group relative flex h-full flex-col items-center overflow-hidden rounded-[20px] border border-border bg-surface px-4 py-6 text-center shadow-card backdrop-blur-glass transition-all duration-300 motion-reduce:transition-none sm:px-5 sm:py-7 dark:bg-surface-glass dark:shadow-glass",
                    "hover:-translate-y-1.5 hover:border-brand-red/50 hover:shadow-[0_14px_30px_rgba(230,36,45,0.16)] motion-reduce:hover:translate-y-0",
                    valuesRevealed ? "translate-y-0 opacity-100" : "translate-y-4 opacity-0"
                  )}
                >
                  <ValueIcon
                    id={iconId}
                    className="transition-transform duration-300 group-hover:-translate-y-1 group-hover:scale-110 motion-reduce:transition-none motion-reduce:group-hover:translate-y-0 motion-reduce:group-hover:scale-100"
                  />
                  <h3 className="mt-3.5 mb-2 font-display text-[21px] leading-[1.1] text-text sm:text-[24px]">
                    {item.title}
                  </h3>
                  <p className="max-w-[22ch] font-sans text-[13.5px] leading-[1.5] text-muted sm:text-[14.5px]">
                    {item.description}
                  </p>

                  {/* Animated thick colored bottom border */}
                  <span
                    aria-hidden="true"
                    style={{
                      transitionDelay: valuesReducedMotion ? "0ms" : `${idx * 90 + 120}ms`,
                    }}
                    className={cn(
                      "absolute inset-x-0 bottom-0 h-1.5 origin-left transition-transform duration-500 motion-reduce:transition-none",
                      VALUE_ACCENT_BG[iconId],
                      valuesRevealed ? "scale-x-100" : "scale-x-0"
                    )}
                  />
                </article>
              );
            })}
          </div>
        </Container>
      </section>

      {/* 8. Closing CTA Band */}
      <AboutCtaBand />
    </div>
  );
}
