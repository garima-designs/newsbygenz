import { Container } from "@/components/ui/Container";
import { FlashLines } from "@/components/ui/FlashLines";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { StickerImage } from "@/components/ui/StickerImage";
import type { AboutContent, AboutPortraitAssets } from "@/features/about/about.content";
import { cn } from "@/lib/utils";

interface BeliefCardsProps {
  cards: AboutContent["cards"];
  ariaLabel: string;
  assets: AboutPortraitAssets;
}

interface CompactCardProps {
  headingId: string;
  title: string;
  body: string;
  imageSrc: string;
  imageAlt: string;
  imageWidth: number;
  imageHeight: number;
  surfaceClassName: string;
}

function CompactStatementCard({
  headingId,
  title,
  body,
  imageSrc,
  imageAlt,
  imageWidth,
  imageHeight,
  surfaceClassName,
}: CompactCardProps) {
  return (
    <article
      aria-labelledby={headingId}
      className={cn(
        "relative overflow-hidden rounded-[28px] border p-5 backdrop-blur-glass sm:px-6 sm:pt-7 sm:pb-6 dark:shadow-glass",
        surfaceClassName
      )}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{ backgroundImage: "var(--about-card-sheen)" }}
      />

      <div className="relative z-10 grid grid-cols-[110px_1fr] items-end gap-x-4 gap-y-3 sm:grid-cols-[175px_1fr] sm:grid-rows-[auto_1fr] sm:items-stretch sm:gap-x-6">
        <div className="relative flex items-end justify-start sm:row-span-2 sm:-mb-6 sm:-ml-6 sm:self-end">
          <FlashLines
            outlined
            className="absolute -top-2 right-0 z-20 h-7 w-7 sm:-top-3 sm:right-1 sm:h-9 sm:w-9"
          />
          <StickerImage
            src={imageSrc}
            alt={imageAlt}
            width={imageWidth}
            height={imageHeight}
            loading="lazy"
            sizes="(max-width: 639px) 110px, 185px"
            className="h-[110px] w-auto object-bottom sm:h-[220px]"
          />
        </div>

        <div className="self-center sm:self-start sm:pt-1">
          <SectionTitle
            headingId={headingId}
            title={title}
            headingClassName="text-[28px] sm:text-[36px] lg:text-[42px] text-about-heading"
            underlineClassName="mt-2 h-1 w-12"
          />
        </div>

        <p className="col-span-2 font-sans text-[15.5px] leading-[1.52] text-about-bento-ink/90 sm:col-span-1 sm:text-[17px]">
          {body}
        </p>
      </div>
    </article>
  );
}

/**
 * Editorial statement block: "What We Believe In?" (ice blue light / glass dark),
 * "Our Mission?" (pale pink light / glass dark), and full-width "Our Promise?" below.
 */
export function BeliefCards({ cards, ariaLabel, assets }: BeliefCardsProps) {
  return (
    <section aria-label={ariaLabel} className="pb-12 sm:pb-16 lg:pb-[72px]">
      <Container className="max-w-[1200px]">
        <div className="grid gap-6 md:grid-cols-2 lg:gap-8">
          <CompactStatementCard
            headingId="about-believe-heading"
            title={cards.believe.title}
            body={cards.believe.body}
            imageSrc={assets["person-mic"]}
            imageAlt={cards.believe.imageAlt}
            imageWidth={333}
            imageHeight={440}
            surfaceClassName="bg-about-believe border-about-believe-border"
          />
          <CompactStatementCard
            headingId="about-mission-heading"
            title={cards.mission.title}
            body={cards.mission.body}
            imageSrc={assets["person-pen"]}
            imageAlt={cards.mission.imageAlt}
            imageWidth={357}
            imageHeight={440}
            surfaceClassName="bg-about-mission border-about-mission-border"
          />
        </div>

        {/* Full-width Our Promise: transparent with pale-blue polygon in Light, dark glass card in Dark */}
        <article
          aria-labelledby="about-promise-heading"
          className="relative mt-8 overflow-visible rounded-[24px] border border-transparent bg-transparent py-4 lg:mt-10 dark:overflow-hidden dark:border-about-believe-border dark:bg-surface-glass dark:px-8 dark:pt-7 dark:pb-6 dark:shadow-glass dark:backdrop-blur-glass"
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 hidden dark:block"
            style={{ backgroundImage: "var(--about-card-sheen)" }}
          />

          <div className="relative z-10 grid grid-cols-[110px_1fr] items-end gap-x-5 gap-y-4 sm:grid-cols-[270px_1fr] sm:grid-rows-[auto_1fr] sm:items-center sm:gap-x-10 lg:grid-cols-[310px_1fr]">
            <div className="relative flex items-center justify-center sm:row-span-2 dark:sm:-mb-6 dark:sm:-ml-6 dark:sm:self-end">
              {/* Slanted pale-blue polygon backdrop behind camera portrait (Light theme only) */}
              <svg
                viewBox="0 0 320 260"
                fill="none"
                aria-hidden="true"
                className="pointer-events-none absolute -inset-x-3 -inset-y-2 h-[115%] w-[112%] select-none dark:hidden"
              >
                <polygon points="36,10 296,44 316,228 0,254" fill="var(--about-blob-bg)" />
              </svg>
              <FlashLines
                outlined
                className="absolute -top-2 right-0 z-20 h-7 w-7 sm:-top-3 sm:right-2 sm:h-10 sm:w-10"
              />
              <StickerImage
                src={assets["person-camera"]}
                alt={cards.promise.imageAlt}
                width={511}
                height={420}
                loading="lazy"
                sizes="(max-width: 639px) 110px, 280px"
                className="relative z-10 h-[110px] w-auto object-bottom sm:h-[230px]"
              />
            </div>

            <div className="self-center sm:self-end">
              <SectionTitle
                headingId="about-promise-heading"
                title={cards.promise.title}
                headingClassName="text-[32px] sm:text-[42px] lg:text-[48px] text-about-heading"
                underlineClassName="mt-2.5 h-[5px] w-14"
              />
            </div>

            <p className="col-span-2 max-w-[66ch] font-sans text-[15.5px] leading-[1.55] text-about-bento-ink/90 sm:col-span-1 sm:self-start sm:text-[17.5px]">
              {cards.promise.body}
            </p>
          </div>
        </article>
      </Container>
    </section>
  );
}
