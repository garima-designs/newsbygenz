"use client";

import { Container } from "@/components/ui/Container";
import { SafeImage } from "@/components/ui/SafeImage";
import {
  BannerBlueHills,
  BannerWaveCutout,
  RedFlashAccent,
  RedSquiggle,
} from "@/features/about/AboutDecorations";
import { useMessages } from "@/i18n/context";

/**
 * Full-bleed navy brand banner at the top of `/about`.
 * Keeps crisp white typography, red accent underline, yellow geometric spots,
 * editorial cutout illustrations, and a bottom wave divider in both Dark and Light themes.
 */
export function AboutBanner() {
  const { about } = useMessages();
  const { banner } = about;

  return (
    <section
      aria-labelledby="about-hero-title"
      className="relative isolate overflow-hidden pt-10 text-on-brand sm:pt-14 lg:pt-16"
      style={{ background: "var(--about-banner-bg)" }}
    >
      {/* Left yellow disc & right floating yellow accent dot */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-10 -left-12 h-28 w-28 rounded-full bg-brand-yellow sm:bottom-12 sm:-left-10 sm:h-40 sm:w-40 lg:h-48 lg:w-48"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 right-4 h-9 w-9 -translate-y-1/2 rounded-full bg-brand-yellow sm:top-[40%] sm:right-10 sm:h-12 sm:w-12 lg:right-14 lg:h-14 lg:w-14"
      />

      <Container className="relative z-10 flex flex-col items-center text-center">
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
        <p className="mt-4 max-w-2xl font-heading text-base font-medium text-on-brand/95 sm:text-xl lg:text-[26px] lg:leading-snug">
          {banner.tagline}
        </p>
      </Container>

      {/* Bottom illustrated collage anchored right into the wave edge */}
      <div className="relative mx-auto mt-6 max-w-[1360px] px-3 sm:mt-8 sm:px-6 lg:mt-10">
        <BannerBlueHills className="pointer-events-none absolute inset-x-0 bottom-0 h-16 sm:h-24" />

        <div className="relative z-10 -mb-2 flex items-end justify-between gap-2 sm:-mb-3 sm:gap-4 lg:px-4">
          <div className="relative flex shrink-0 items-end">
            <SafeImage
              src="/about/megaphone.webp"
              alt={banner.megaphoneAlt}
              width={172}
              height={148}
              priority
              className="h-auto w-[108px] object-contain sm:w-[144px] lg:w-[172px]"
            />
            <RedFlashAccent className="mb-8 -ml-1 h-9 w-9 rotate-[24deg] sm:mb-12 sm:h-11 sm:w-11" />
          </div>

          <div className="shrink-0">
            <SafeImage
              src="/about/newspaper-stack.webp"
              alt={banner.newspaperAlt}
              width={256}
              height={109}
              priority
              className="h-auto w-[158px] object-contain sm:w-[214px] lg:w-[256px]"
            />
          </div>

          <div className="hidden shrink-0 md:block">
            <SafeImage
              src="/about/camera.webp"
              alt={banner.cameraAlt}
              width={192}
              height={98}
              priority
              className="h-auto w-[148px] object-contain lg:w-[192px]"
            />
          </div>

          <div className="relative hidden shrink-0 items-end sm:flex">
            <RedSquiggle className="mr-1 mb-10 h-11 w-11 lg:mb-12 lg:h-13 lg:w-13" />
            <SafeImage
              src="/about/laptop.webp"
              alt={banner.laptopAlt}
              width={188}
              height={122}
              priority
              className="h-auto w-[134px] object-contain lg:w-[188px]"
            />
          </div>
        </div>
      </div>

      {/* Seamless transition into active Light (--bg) or Dark (--bg) page background */}
      <BannerWaveCutout className="relative z-20 -mt-3 h-7 sm:-mt-5 sm:h-10 lg:h-11" />
    </section>
  );
}
