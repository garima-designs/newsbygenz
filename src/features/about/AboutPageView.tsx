"use client";

import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { Container } from "@/components/ui/Container";
import { SafeImage } from "@/components/ui/SafeImage";
import { RedFlashAccent, ValueIcon, type ValueIconId } from "@/features/about/AboutDecorations";
import { useMessages } from "@/i18n/context";
import { cn } from "@/lib/utils";

const VALUE_BORDER_CLASSES: Record<ValueIconId, string> = {
  credible: "border-b-4 border-b-brand-blue",
  curious: "border-b-4 border-b-brand-red",
  "youth-first": "border-b-4 border-b-brand-yellow",
  "no-cap": "border-b-4 border-b-brand-red",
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
}: StatementCardProps) {
  const isWide = variant === "wide";

  return (
    <article
      aria-labelledby={headingId}
      className={cn(
        "relative overflow-hidden rounded-[24px] border border-border bg-surface shadow-card backdrop-blur-glass dark:bg-surface-glass dark:shadow-glass",
        "flex flex-col gap-5 px-6 pt-6 pb-6 sm:flex-row sm:items-end sm:px-7 sm:pt-7 sm:pb-0",
        isWide && "sm:gap-8 sm:px-9"
      )}
    >
      <div
        className={cn(
          "relative shrink-0 self-start sm:self-end",
          isWide ? "w-[132px] sm:w-[205px] lg:w-[230px]" : "w-[104px] sm:w-[136px]"
        )}
      >
        <RedFlashAccent
          className={cn(
            "absolute z-20",
            isWide
              ? "-top-3 -right-4 h-9 w-9 sm:top-0 sm:-right-2 sm:h-10 sm:w-10"
              : "-top-2 -right-4 h-8 w-8 sm:-top-1 sm:-right-4 sm:h-9 sm:w-9"
          )}
        />
        <SafeImage
          src={imageSrc}
          alt={imageAlt}
          width={imageWidth}
          height={imageHeight}
          loading="lazy"
          className="relative z-10 h-auto w-full object-contain drop-shadow-[0_10px_20px_rgba(15,23,42,0.2)]"
        />
      </div>

      <div className="min-w-0 flex-1 sm:pb-7">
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
          className="mt-2.5 mb-3.5 block h-1 w-10 rounded-full bg-brand-red"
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

/**
 * Main About Us body below the banner: Breadcrumbs, Who We Are?, three editorial
 * statement cards (What We Believe In?, Our Mission?, Our Promise?), and Our Values.
 */
export function AboutPageView() {
  const { about } = useMessages();
  const { whoWeAre, cards, values } = about;

  return (
    <div className="bg-bg pb-16 text-text md:pb-24">
      <Container className="pt-5 sm:pt-7">
        <Breadcrumbs items={[{ label: about.breadcrumb }]} />

        {/* Section 1: Who We Are? */}
        <section aria-labelledby="about-who-heading" className="py-4 sm:py-8">
          <div className="grid items-center gap-8 lg:grid-cols-[0.92fr_1.08fr] lg:gap-12">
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
                className="mt-3 mb-5 block h-1 w-14 rounded-full bg-brand-red"
              />
              <div className="space-y-4 font-sans text-[15.5px] leading-[1.6] text-text/90 sm:text-[17px]">
                {whoWeAre.paragraphs.map((paragraph, idx) => (
                  <p key={idx}>{paragraph}</p>
                ))}
              </div>
            </div>

            <div className="relative mx-auto flex w-full max-w-[460px] items-center justify-center lg:max-w-none">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute h-[250px] w-[250px] rounded-full blur-xs sm:h-[320px] sm:w-[320px]"
                style={{ backgroundColor: "var(--about-blob-bg)" }}
              />
              <RedFlashAccent className="absolute top-1 right-4 z-20 h-9 w-9 sm:top-2 sm:right-10 sm:h-11 sm:w-11" />
              <SafeImage
                src="/about/group-four.webp"
                alt={whoWeAre.imageAlt}
                width={372}
                height={230}
                loading="lazy"
                className="relative z-10 h-auto w-[300px] object-contain drop-shadow-[0_14px_26px_rgba(15,23,42,0.24)] sm:w-[400px] lg:w-[445px]"
              />
            </div>
          </div>
        </section>

        {/* Section 2: Three Editorial Statement Cards */}
        <section aria-label={about.breadcrumb} className="mt-8 sm:mt-10">
          <div className="grid gap-6 md:grid-cols-2">
            <StatementCard
              headingId="about-believe-heading"
              title={cards.believe.title}
              body={cards.believe.body}
              imageSrc="/about/person-mic.webp"
              imageAlt={cards.believe.imageAlt}
              imageWidth={131}
              imageHeight={175}
              variant="compact"
            />
            <StatementCard
              headingId="about-mission-heading"
              title={cards.mission.title}
              body={cards.mission.body}
              imageSrc="/about/person-notebook.webp"
              imageAlt={cards.mission.imageAlt}
              imageWidth={139}
              imageHeight={175}
              variant="compact"
            />
          </div>

          <div className="mt-6">
            <StatementCard
              headingId="about-promise-heading"
              title={cards.promise.title}
              body={cards.promise.body}
              imageSrc="/about/person-camera.webp"
              imageAlt={cards.promise.imageAlt}
              imageWidth={178}
              imageHeight={143}
              variant="wide"
            />
          </div>
        </section>

        {/* Section 3: Our Values */}
        <section aria-labelledby="about-values-heading" className="mt-14 sm:mt-16">
          <div className="mb-8 flex items-center justify-center gap-4 sm:gap-6">
            <span
              aria-hidden="true"
              className="h-[3px] w-12 rounded-full bg-gradient-to-l from-brand-red to-transparent sm:w-28"
            />
            <h2
              id="about-values-heading"
              className="shrink-0 text-center font-display text-[34px] leading-[1.05] text-text sm:text-[44px]"
            >
              {values.title}
            </h2>
            <span
              aria-hidden="true"
              className="h-[3px] w-12 rounded-full bg-gradient-to-r from-brand-red to-transparent sm:w-28"
            />
          </div>

          <div className="grid grid-cols-2 gap-4 sm:gap-5 lg:grid-cols-4">
            {values.items.map((item) => {
              const iconId = item.id as ValueIconId;
              return (
                <article
                  key={item.id}
                  className={cn(
                    "flex flex-col items-center rounded-[20px] border border-border bg-surface px-4 py-6 text-center shadow-card backdrop-blur-glass transition-transform duration-200 hover:-translate-y-1 motion-reduce:transition-none motion-reduce:hover:translate-y-0 sm:px-5 sm:py-7 dark:bg-surface-glass dark:shadow-glass",
                    VALUE_BORDER_CLASSES[iconId]
                  )}
                >
                  <ValueIcon id={iconId} />
                  <h3 className="mt-3.5 mb-2 font-display text-[21px] leading-[1.1] text-text sm:text-[24px]">
                    {item.title}
                  </h3>
                  <p className="max-w-[22ch] font-sans text-[13.5px] leading-[1.5] text-muted sm:text-[14.5px]">
                    {item.description}
                  </p>
                </article>
              );
            })}
          </div>
        </section>
      </Container>
    </div>
  );
}
