"use client";

import { Container } from "@/components/ui/Container";
import { FlashLines } from "@/components/ui/FlashLines";
import { Reveal, RevealGroup } from "@/components/ui/Reveal";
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
  revealVariant: "slide-left" | "slide-right";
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
  revealVariant,
}: CompactCardProps) {
  return (
    <Reveal variant={revealVariant}>
      <article
        aria-labelledby={headingId}
        className={cn(
          "group relative overflow-hidden rounded-[28px] border p-5 backdrop-blur-glass transition-[transform,box-shadow,border-color] duration-300 ease-[var(--ease-out)] hover:-translate-y-1.5 hover:border-brand-blue/45 hover:shadow-glass motion-reduce:transition-none motion-reduce:hover:translate-y-0 sm:px-6 sm:pt-7 sm:pb-6",
          surfaceClassName
        )}
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{ backgroundImage: "var(--about-card-sheen)" }}
        />

        <div className="relative z-10 grid grid-cols-[110px_1fr] items-end gap-x-4 gap-y-3 sm:grid-cols-[175px_1fr] sm:grid-rows-[auto_1fr] sm:items-stretch sm:gap-x-6">
          <div className="relative -mb-5 -ml-5 flex items-end justify-start overflow-hidden sm:row-span-2 sm:-mb-6 sm:-ml-6 sm:self-end">
            <FlashLines
              outlined
              className="motion-pulse-lines about-pulse-hover absolute top-1 right-1 z-20 h-7 w-7 sm:top-2 sm:right-2 sm:h-9 sm:w-9"
            />
            <StickerImage
              src={imageSrc}
              alt={imageAlt}
              width={imageWidth}
              height={imageHeight}
              loading="lazy"
              sizes="(max-width: 639px) 110px, 185px"
              className="-mb-px h-[126px] w-auto origin-bottom object-bottom transition-transform duration-300 ease-[var(--ease-out)] group-hover:scale-[1.04] group-hover:-rotate-1 motion-reduce:transition-none motion-reduce:group-hover:scale-100 motion-reduce:group-hover:rotate-0 sm:h-[228px]"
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
    </Reveal>
  );
}

/**
 * Editorial statement block: "What We Believe In?", "Our Mission?",
 * and full-width "Our Promise?" — single unified layout recolored via CSS tokens across Light and Dark.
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
            imageWidth={327}
            imageHeight={429}
            surfaceClassName="bg-about-believe border-about-believe-border"
            revealVariant="slide-left"
          />
          <CompactStatementCard
            headingId="about-mission-heading"
            title={cards.mission.title}
            body={cards.mission.body}
            imageSrc={assets["person-pen"]}
            imageAlt={cards.mission.imageAlt}
            imageWidth={368}
            imageHeight={429}
            surfaceClassName="bg-about-mission border-about-mission-border"
            revealVariant="slide-right"
          />
        </div>

        {/* Full-width Our Promise: slanted polygon backdrop + bottom-clipped seamless camera man */}
        <article
          aria-labelledby="about-promise-heading"
          className="group relative mt-8 py-4 lg:mt-10"
        >
          <div className="relative z-10 grid grid-cols-[120px_1fr] items-end gap-x-5 gap-y-4 sm:grid-cols-[270px_1fr] sm:grid-rows-[auto_1fr] sm:items-center sm:gap-x-10 lg:grid-cols-[310px_1fr]">
            <Reveal
              variant="slide-left"
              className="relative flex items-end justify-center overflow-hidden rounded-b-[18px] sm:row-span-2"
            >
              <svg
                viewBox="0 0 320 260"
                fill="none"
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 h-[108%] w-full select-none"
              >
                <polygon points="36,10 296,44 316,260 0,260" fill="var(--about-blob-bg)" />
              </svg>
              <FlashLines
                outlined
                className="motion-pulse-lines about-pulse-hover absolute top-1 right-1 z-20 h-7 w-7 sm:top-2 sm:right-3 sm:h-10 sm:w-10"
              />
              <StickerImage
                src={assets["person-camera"]}
                alt={cards.promise.imageAlt}
                width={532}
                height={409}
                loading="lazy"
                sizes="(max-width: 639px) 120px, 280px"
                className="relative z-10 -mb-px h-[112px] w-auto origin-bottom object-bottom transition-transform duration-300 ease-[var(--ease-out)] group-hover:scale-[1.04] motion-reduce:transition-none motion-reduce:group-hover:scale-100 sm:h-[230px]"
              />
            </Reveal>

            <Reveal variant="fade-up" delay={80} className="self-center sm:self-end">
              <SectionTitle
                headingId="about-promise-heading"
                title={cards.promise.title}
                headingClassName="text-[32px] sm:text-[42px] lg:text-[48px] text-about-heading"
                underlineClassName="mt-2.5 h-[5px] w-14"
              />
            </Reveal>

            <RevealGroup staggerMs={70} className="col-span-2 sm:col-span-1 sm:self-start">
              <p className="max-w-[66ch] font-sans text-[15.5px] leading-[1.55] text-about-bento-ink/90 sm:text-[17.5px]">
                {cards.promise.body}
              </p>
            </RevealGroup>
          </div>
        </article>
      </Container>
    </section>
  );
}
