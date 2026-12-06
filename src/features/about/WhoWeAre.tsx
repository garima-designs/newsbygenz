"use client";

import { Container } from "@/components/ui/Container";
import { FlashLines } from "@/components/ui/FlashLines";
import { Reveal, RevealGroup } from "@/components/ui/Reveal";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { StickerImage } from "@/components/ui/StickerImage";
import type { AboutContent, AboutPortraitAssets } from "@/features/about/about.content";

interface WhoWeAreProps {
  whoWeAre: AboutContent["whoWeAre"];
  assets: AboutPortraitAssets;
}

/**
 * Section 1 of `/about`: "ABOUT US" pill + "Who We Are?" copy (~46%) with staggered paragraph reveal
 * paired with a floating group sticker photo framed against a softly breathing circle backdrop.
 */
export function WhoWeAre({ whoWeAre, assets }: WhoWeAreProps) {
  return (
    <section aria-labelledby="about-who-heading" className="py-12 sm:py-16 lg:py-20">
      <Container className="max-w-[1200px]">
        <div className="grid items-center gap-10 lg:grid-cols-[0.46fr_0.54fr] lg:gap-12">
          <Reveal variant="slide-left">
            <span className="inline-flex items-center rounded-pill bg-about-badge px-4 py-1 font-heading text-xs font-bold tracking-wider text-about-badge-text uppercase">
              {whoWeAre.badge}
            </span>
            <SectionTitle
              headingId="about-who-heading"
              title={whoWeAre.title}
              headingClassName="mt-3.5 text-[44px] sm:text-[58px] lg:text-[72px] text-about-heading"
              underlineClassName="mt-3 mb-5 h-[5px] w-16"
            />
            <RevealGroup
              staggerMs={70}
              className="space-y-4 font-sans text-base leading-[1.55] text-about-bento-ink sm:text-[18px]"
            >
              {whoWeAre.paragraphs.map((paragraph, idx) => (
                <p key={idx}>{paragraph}</p>
              ))}
            </RevealGroup>
          </Reveal>

          <Reveal
            variant="slide-right"
            className="relative flex w-full items-center justify-center"
          >
            <svg
              viewBox="0 0 420 420"
              fill="none"
              aria-hidden="true"
              className="motion-circle-breathe pointer-events-none absolute h-[280px] w-[280px] select-none sm:h-[380px] sm:w-[380px] lg:h-[420px] lg:w-[420px]"
            >
              <circle cx="210" cy="210" r="196" fill="var(--about-blob-bg)" />
            </svg>
            <FlashLines
              outlined
              className="motion-pulse-lines absolute top-0 right-2 z-20 h-10 w-10 sm:top-2 sm:right-6 sm:h-12 sm:w-12"
            />
            <div className="relative z-10 w-full max-w-[540px] overflow-hidden rounded-b-[40px] [mask-image:linear-gradient(to_bottom,black_88%,transparent_100%)]">
              <StickerImage
                src={assets["people-group"]}
                alt={whoWeAre.imageAlt}
                width={767}
                height={449}
                loading="lazy"
                sizes="(max-width: 1023px) 92vw, 540px"
                className="motion-float-slow -mb-px h-auto w-full"
              />
            </div>
          </Reveal>
        </div>
      </Container>
    </section>
  );
}
