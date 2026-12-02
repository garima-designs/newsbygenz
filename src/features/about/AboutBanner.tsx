"use client";

import { useEffect, useState } from "react";
import { Container } from "@/components/ui/Container";
import { SafeImage } from "@/components/ui/SafeImage";
import { BannerWaveCutout, RedFlashAccent } from "@/features/about/AboutDecorations";
import { usePrefersReducedMotion } from "@/hooks/useReveal";
import { useMessages } from "@/i18n/context";

/**
 * Full-bleed navy brand banner at the top of `/about`.
 * Renders semantic `<h1>` headline + underline + tagline above a single continuous
 * illustration strip whose top edge dissolves into navy and whose bottom flows into `var(--bg)`.
 */
export function AboutBanner() {
  const { about } = useMessages();
  const { banner } = about;
  const reducedMotion = usePrefersReducedMotion();
  const [parallaxY, setParallaxY] = useState(0);

  useEffect(() => {
    if (reducedMotion) return;

    let frame = 0;
    const onScroll = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        setParallaxY(Math.min(20, Math.round(window.scrollY * 0.07)));
      });
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [reducedMotion]);

  return (
    <section
      aria-labelledby="about-hero-title"
      className="relative isolate overflow-hidden pt-10 text-on-brand sm:pt-14 lg:pt-16"
      style={{ background: "var(--about-banner-bg)" }}
    >
      <Container className="relative z-20 flex flex-col items-center text-center">
        <h1
          id="about-hero-title"
          className="font-display text-[44px] leading-[1.02] tracking-tight text-on-brand sm:text-[60px] lg:text-[72px]"
        >
          {banner.title}
        </h1>
        <span
          aria-hidden="true"
          className="mt-3 block h-[5px] w-24 rounded-full bg-brand-red sm:w-28"
        />
        <p className="mt-4 max-w-2xl font-heading text-base font-medium text-on-brand/95 sm:text-xl lg:text-[25px] lg:leading-snug">
          {banner.tagline}
        </p>
      </Container>

      {/* Single continuous illustration strip anchored bottom, softly masked on top */}
      <div
        className="animate-about-strip-in relative z-10 mx-auto -mt-4 w-full max-w-[1440px] motion-reduce:animate-none sm:-mt-8 lg:-mt-10"
        style={reducedMotion ? undefined : { transform: `translateY(${parallaxY}px)` }}
      >
        <RedFlashAccent
          pulse
          className="pointer-events-none absolute top-[24%] left-[19%] z-20 hidden h-9 w-9 rotate-[18deg] md:block lg:h-11 lg:w-11"
        />
        <SafeImage
          src="/about/banner-strip.webp"
          alt={banner.stripAlt}
          width={1024}
          height={231}
          priority
          className="about-strip-mask h-[220px] w-full object-cover object-[58%_bottom] md:h-[268px] md:object-bottom lg:h-[325px]"
        />
      </div>

      {/* Wavy divider blending banner cleanly into Light (--bg) or Dark (--bg) */}
      <BannerWaveCutout className="relative z-20 -mt-7 h-8 sm:-mt-10 sm:h-11 lg:h-12" />
    </section>
  );
}
