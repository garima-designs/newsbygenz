import Image from "next/image";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { Container } from "@/components/ui/Container";
import type { AboutContent } from "@/features/about/about.content";

interface AboutBannerProps {
  banner: AboutContent["banner"];
  breadcrumbLabel: string;
}

/**
 * Unified About banner matching `about-light-banner.png` across both Light and Dark themes.
 * Uses CSS tokens (`--about-banner-bg`, `--about-light-wave`, `--about-heading-color`) for
 * automatic dark-mode recoloring paired with one transparent strip cutout (`banner-strip-light.webp`).
 */
export function AboutBanner({ banner, breadcrumbLabel }: AboutBannerProps) {
  return (
    <section
      aria-labelledby="about-hero-title"
      className="relative overflow-hidden text-about-heading"
      style={{ background: "var(--about-banner-bg)" }}
    >
      {/* Slim Breadcrumbs row at top with Back to Home outlined pill and 1px divider */}
      <div className="border-b border-border">
        <Container className="max-w-[1200px] py-2.5">
          <Breadcrumbs
            items={[{ label: breadcrumbLabel }]}
            separator=">"
            actionVariant="outlined"
            className="mb-0 border-b-0 pb-0"
          />
        </Container>
      </div>

      {/* Inline sweeping wave behind lower strip, recolored automatically via --about-light-wave */}
      <svg
        viewBox="0 0 1440 240"
        preserveAspectRatio="none"
        fill="none"
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[170px] w-full sm:h-[210px] lg:h-[260px]"
      >
        <path
          d="M0 130C210 185 450 92 760 120C1060 148 1270 65 1440 12V240H0V130Z"
          fill="var(--about-light-wave)"
        />
      </svg>

      {/* Center hero typography in upper third */}
      <Container className="relative z-20 flex max-w-[1200px] flex-col items-center pt-7 text-center sm:pt-10 lg:pt-12">
        <h1
          id="about-hero-title"
          className="font-display text-[46px] leading-[0.98] tracking-tight text-about-heading sm:text-[72px] lg:text-[96px]"
        >
          {banner.title}
        </h1>
        <span
          aria-hidden="true"
          className="mt-3 block h-[5px] w-32 rounded-full bg-brand-red sm:w-44 lg:mt-4 lg:h-[6px] lg:w-[210px]"
        />
        <p className="mt-4 max-w-3xl font-heading text-[17px] leading-snug font-semibold text-about-heading/95 sm:text-[23px] lg:text-[32px]">
          {banner.tagline}
        </p>
      </Container>

      {/* Single transparent 2x banner cutout anchored to bottom across Light & Dark themes */}
      <div className="relative z-10 mx-auto -mt-2 w-full max-w-[1440px] sm:-mt-8 lg:-mt-14">
        <Image
          src="/about/banner-strip-light.webp"
          alt={banner.stripAlt}
          width={2048}
          height={416}
          sizes="100vw"
          priority
          className="about-strip-feather-mask h-[190px] w-full object-cover object-[54%_bottom] sm:h-[235px] md:object-bottom lg:h-[310px]"
        />
      </div>

      {/* Bottom edge blend seamlessly into page surface (--about-page-bg) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-6 bg-gradient-to-b from-transparent to-about-page lg:h-10"
      />
    </section>
  );
}
