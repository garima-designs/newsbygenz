"use client";

import { Container } from "@/components/ui/Container";
import { SafeImage } from "@/components/ui/SafeImage";
import { useMessages } from "@/i18n/context";

/**
 * Full-bleed dark navy hero banner faithfully matched to `docs/design-reference/about-banner.png`.
 * Title + red underline + tagline sit in the upper third over a rich top-left blue glow,
 * while the 2x upscaled illustration strip anchors at the bottom edge with feathered edges.
 */
export function AboutBanner() {
  const { about } = useMessages();
  const { banner } = about;

  return (
    <section
      aria-labelledby="about-hero-title"
      className="relative flex min-h-[260px] flex-col justify-between overflow-hidden text-on-brand md:min-h-[300px] lg:min-h-[420px]"
      style={{ background: "var(--about-banner-bg)" }}
    >
      <Container className="relative z-20 flex max-w-[1200px] flex-col items-center pt-7 text-center sm:pt-9 lg:pt-11">
        <h1
          id="about-hero-title"
          className="font-display text-[44px] leading-[0.98] tracking-tight text-on-brand sm:text-[64px] lg:text-[96px]"
        >
          {banner.title}
        </h1>
        <span
          aria-hidden="true"
          className="mt-3 block h-[5px] w-28 rounded-full bg-brand-red sm:w-36 lg:mt-4 lg:h-[6px] lg:w-[170px]"
        />
        <p className="mt-3.5 max-w-3xl font-heading text-[16px] leading-snug font-medium text-on-brand/95 sm:text-[22px] lg:mt-4 lg:text-[32px]">
          {banner.tagline}
        </p>
      </Container>

      {/* Bottom continuous illustration band, feathered at top/sides/bottom into banner & page navy */}
      <div className="relative z-10 mx-auto -mt-12 w-full max-w-[1440px] sm:-mt-20 lg:-mt-28">
        <SafeImage
          src="/about/banner-strip.webp"
          alt={banner.stripAlt}
          width={2048}
          height={462}
          priority
          className="about-strip-feather-mask h-[190px] w-full object-cover object-[56%_bottom] sm:h-[235px] md:object-bottom lg:h-[340px]"
        />
      </div>

      {/* Smooth dark-navy blend right into `.brand-dark` page background below banner */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-8 bg-gradient-to-b from-transparent to-bg lg:h-12"
      />
    </section>
  );
}
