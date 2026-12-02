"use client";

import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { Container } from "@/components/ui/Container";
import { SafeImage } from "@/components/ui/SafeImage";
import {
  AboutGroupBlob,
  DEFAULT_ABOUT_PORTRAIT_ASSETS,
  RedFlashAccent,
  ValueIcon,
  type AboutPortraitAssets,
  type ValueIconId,
} from "@/features/about/AboutDecorations";
import { useMessages } from "@/i18n/context";
import { cn } from "@/lib/utils";

const VALUE_BORDER_CLASSES: Record<ValueIconId, string> = {
  credible: "border-b-brand-blue",
  curious: "border-b-brand-red",
  "youth-first": "border-b-brand-yellow",
  "no-cap": "border-b-brand-red",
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
        "relative rounded-[24px] border border-border bg-surface-glass p-5 shadow-glass backdrop-blur-glass sm:px-6 sm:pt-7 sm:pb-6",
        isWide && "sm:px-8 sm:pt-7 sm:pb-6"
      )}
    >
      {/* Subtle rounded inner top glow */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden rounded-[24px]"
        style={{ backgroundImage: "var(--about-card-sheen)" }}
      />

      {/* Grid handles compact top-left mobile pairing cleanly while allowing bottom-left sticker overhang on desktop */}
      <div
        className={cn(
          "relative z-10 grid grid-cols-[110px_1fr] items-end gap-x-4 gap-y-3 sm:grid-rows-[auto_1fr] sm:items-stretch sm:gap-x-6",
          isWide ? "sm:grid-cols-[250px_1fr]" : "sm:grid-cols-[170px_1fr]"
        )}
      >
        {/* Sticker cutout: small top-left on mobile, full left column anchored/bleeding bottom-left on desktop */}
        <div
          className={cn(
            "relative flex items-end justify-start sm:row-span-2 sm:self-end",
            "sm:-mb-6 sm:-ml-8"
          )}
        >
          <RedFlashAccent
            className={cn(
              "absolute -top-2 right-0 z-20 h-7 w-7 sm:-top-4 sm:h-9 sm:w-9",
              isWide ? "sm:right-2" : "sm:right-1"
            )}
          />
          <SafeImage
            src={imageSrc}
            alt={imageAlt}
            width={imageWidth}
            height={imageHeight}
            loading="lazy"
            className={cn(
              "h-[110px] w-auto object-contain object-bottom drop-shadow-[0_12px_22px_rgba(2,6,18,0.55)] sm:w-auto",
              isWide ? "sm:h-[230px]" : "sm:h-[215px]"
            )}
          />
        </div>

        {/* Heading + short red bar */}
        <div className="self-center sm:self-start sm:pt-1">
          <h2
            id={headingId}
            className={cn(
              "font-display leading-[1.04] text-text",
              isWide
                ? "text-[28px] sm:text-[38px] lg:text-[42px]"
                : "text-[26px] sm:text-[34px] lg:text-[40px]"
            )}
          >
            {title}
          </h2>
          <span aria-hidden="true" className="mt-2.5 block h-1 w-11 rounded-full bg-brand-red" />
        </div>

        {/* Body text spans full width on mobile, stays in right column on desktop */}
        <p
          className={cn(
            "col-span-2 font-sans text-[15.5px] leading-[1.52] text-text/90 sm:col-span-1 sm:text-[17px]",
            isWide && "max-w-[66ch]"
          )}
        >
          {body}
        </p>
      </div>
    </article>
  );
}

/** Slim top breadcrumb row rendered above the dark navy About banner, matching active site theme. */
export function AboutBreadcrumbBar() {
  const { about } = useMessages();

  return (
    <div className="border-b border-border bg-bg">
      <Container className="max-w-[1200px] py-2">
        <Breadcrumbs items={[{ label: about.breadcrumb }]} className="mb-0 border-b-0 pb-0" />
      </Container>
    </div>
  );
}

interface AboutPageViewProps {
  portraitAssets?: AboutPortraitAssets;
}

/**
 * Pixel-faithful About Us body matching `docs/design-reference/about-infographic.png` inside `.brand-dark`:
 * Who We Are -> Three Glass Cards -> Our Values.
 */
export function AboutPageView({
  portraitAssets = DEFAULT_ABOUT_PORTRAIT_ASSETS,
}: AboutPageViewProps) {
  const { about } = useMessages();
  const { whoWeAre, cards, values } = about;

  return (
    <div className="bg-bg pt-10 pb-16 text-text sm:pt-14 sm:pb-24">
      <Container className="max-w-[1200px]">
        {/* Section 1: Who We Are? (~45% copy left, ~55% sticker photo right) */}
        <section aria-labelledby="about-who-heading">
          <div className="grid items-center gap-8 lg:grid-cols-[0.45fr_0.55fr] lg:gap-10">
            <div>
              <span className="inline-flex items-center rounded-pill bg-about-badge px-4 py-1 font-heading text-xs font-bold tracking-wider text-about-badge-text uppercase">
                {whoWeAre.badge}
              </span>
              <h2
                id="about-who-heading"
                className="mt-3.5 font-display text-[44px] leading-[1.02] text-text sm:text-[58px] lg:text-[72px]"
              >
                {whoWeAre.title}
              </h2>
              <span
                aria-hidden="true"
                className="mt-3 mb-5 block h-[5px] w-16 rounded-full bg-brand-red"
              />
              <div className="space-y-4 font-sans text-base leading-[1.5] text-text sm:text-[18px]">
                {whoWeAre.paragraphs.map((paragraph, idx) => (
                  <p key={idx}>{paragraph}</p>
                ))}
              </div>
            </div>

            <div className="relative flex w-full items-center justify-center">
              <AboutGroupBlob className="pointer-events-none absolute h-[290px] w-[290px] sm:h-[390px] sm:w-[390px] lg:h-[430px] lg:w-[430px]" />
              <RedFlashAccent className="absolute -top-1 right-2 z-20 h-10 w-10 sm:top-2 sm:right-8 sm:h-12 sm:w-12" />
              <SafeImage
                src={portraitAssets["people-group"]}
                alt={whoWeAre.imageAlt}
                width={761}
                height={460}
                priority
                className="relative z-10 h-auto w-full max-w-[540px] object-contain drop-shadow-[0_14px_26px_rgba(2,6,18,0.55)]"
              />
            </div>
          </div>
        </section>

        {/* Section 2: Three Glass Cards (40px rhythm gap) */}
        <section aria-label={about.breadcrumb} className="mt-10 sm:mt-14">
          <div className="grid gap-8 md:grid-cols-2 lg:gap-10">
            <StatementCard
              headingId="about-believe-heading"
              title={cards.believe.title}
              body={cards.believe.body}
              imageSrc={portraitAssets["person-mic"]}
              imageAlt={cards.believe.imageAlt}
              imageWidth={336}
              imageHeight={440}
              variant="compact"
            />
            <StatementCard
              headingId="about-mission-heading"
              title={cards.mission.title}
              body={cards.mission.body}
              imageSrc={portraitAssets["person-pen"]}
              imageAlt={cards.mission.imageAlt}
              imageWidth={362}
              imageHeight={440}
              variant="compact"
            />
          </div>

          <div className="mt-8 lg:mt-10">
            <StatementCard
              headingId="about-promise-heading"
              title={cards.promise.title}
              body={cards.promise.body}
              imageSrc={portraitAssets["person-camera"]}
              imageAlt={cards.promise.imageAlt}
              imageWidth={540}
              imageHeight={420}
              variant="wide"
            />
          </div>
        </section>

        {/* Section 3: Our Values (~72px below Promise card) */}
        <section aria-labelledby="about-values-heading" className="mt-14 lg:mt-[72px]">
          <div className="mb-8 flex items-center justify-center gap-4 sm:gap-6">
            <span
              aria-hidden="true"
              className="h-[3px] w-14 rounded-full bg-gradient-to-l from-brand-red to-transparent sm:w-32"
            />
            <h2
              id="about-values-heading"
              className="shrink-0 text-center font-display text-[36px] leading-[1.05] text-text sm:text-[48px]"
            >
              {values.title}
            </h2>
            <span
              aria-hidden="true"
              className="h-[3px] w-14 rounded-full bg-gradient-to-r from-brand-red to-transparent sm:w-32"
            />
          </div>

          <div className="grid grid-cols-2 gap-4 sm:gap-5 lg:grid-cols-4">
            {values.items.map((item) => {
              const iconId = item.id as ValueIconId;
              return (
                <article
                  key={item.id}
                  className={cn(
                    "relative flex h-full flex-col items-center rounded-[20px] border border-b-[5px] border-border bg-surface-glass px-4 py-6 text-center shadow-glass backdrop-blur-glass transition-transform duration-200 hover:-translate-y-1 motion-reduce:transition-none motion-reduce:hover:translate-y-0 sm:px-5 sm:py-7",
                    VALUE_BORDER_CLASSES[iconId]
                  )}
                >
                  <ValueIcon id={iconId} />
                  <h3 className="mt-3.5 mb-2 font-display text-[22px] leading-[1.1] text-text sm:text-[26px]">
                    {item.title}
                  </h3>
                  <p className="max-w-[22ch] font-sans text-[13.5px] leading-[1.45] text-text/85 sm:text-[15px]">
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
