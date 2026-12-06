"use client";

import Image from "next/image";
import { useEffect, useState, type CSSProperties } from "react";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { Container } from "@/components/ui/Container";
import { FlashLines } from "@/components/ui/FlashLines";
import type { AboutContent } from "@/features/about/about.content";
import { prefersReducedMotion } from "@/hooks/useReveal";

interface AboutBannerProps {
  banner: AboutContent["banner"];
  breadcrumbLabel: string;
}

/**
 * Layered, theme-aware About banner assembled from 4 transparent cutouts (`banner-megaphone`,
 * `banner-news`, `banner-camera`, `banner-laptop`) over an inline token-driven SVG wave.
 * Layers stagger fade-in on load and apply subtle rAF-throttled scroll parallax (max 20px).
 */
export function AboutBanner({ banner, breadcrumbLabel }: AboutBannerProps) {
  const [parallaxY, setParallaxY] = useState(0);

  useEffect(() => {
    if (prefersReducedMotion()) return;

    let frameId: number | null = null;
    function updateParallax() {
      frameId = null;
      const clamped = Math.max(-20, Math.min(20, window.scrollY * 0.08));
      setParallaxY(Number(clamped.toFixed(1)));
    }

    function handleScroll() {
      if (frameId === null) {
        frameId = window.requestAnimationFrame(updateParallax);
      }
    }

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      if (frameId !== null) window.cancelAnimationFrame(frameId);
      window.removeEventListener("scroll", handleScroll);
    };
  }, []);

  const titleWords = banner.title.split(/\s+/).filter(Boolean);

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

      {/* Inline sweeping wave behind lower collage, token-recolored in Light (#dcebff) & Dark */}
      <svg
        viewBox="0 0 1440 240"
        preserveAspectRatio="none"
        fill="none"
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[170px] w-full sm:h-[220px] lg:h-[260px]"
      >
        <path
          d="M0 130C210 185 450 92 760 120C1060 148 1270 65 1440 12V240H0V130Z"
          fill="var(--about-light-wave)"
        />
      </svg>

      {/* Subtle brand yellow drifting accent circles (zero rectangular edges) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 mx-auto max-w-[1440px]"
      >
        <span className="motion-circle-drift absolute bottom-20 -left-8 h-28 w-28 rounded-full bg-brand-yellow/90 sm:bottom-24 sm:left-6 sm:h-36 sm:w-36 lg:h-44 lg:w-44" />
        <span
          className="motion-circle-drift absolute right-6 bottom-32 h-10 w-10 rounded-full bg-brand-yellow/90 sm:right-14 sm:bottom-44 sm:h-14 sm:w-14 lg:h-16 lg:w-16"
          style={{ animationDelay: "1.4s" }}
        />
      </div>

      {/* Center hero typography in upper half */}
      <Container className="relative z-20 flex max-w-[1200px] flex-col items-center pt-7 text-center sm:pt-10 lg:pt-12">
        <h1
          id="about-hero-title"
          className="font-display text-[46px] leading-[0.98] tracking-tight text-about-heading sm:text-[72px] lg:text-[96px]"
        >
          {titleWords.map((word, idx) => (
            <span key={idx}>
              <span className="hero-word-mask">
                <span
                  className="hero-word-inner"
                  style={
                    {
                      "--word-index": idx,
                      animation: "kbg-word-mask 500ms var(--ease-out) both",
                      animationDelay: `${idx * 80}ms`,
                    } as CSSProperties
                  }
                >
                  {word}
                </span>
              </span>
              {idx < titleWords.length - 1 ? " " : null}
            </span>
          ))}
        </h1>
        <span
          aria-hidden="true"
          className="animate-underline-draw mt-3 block h-[5px] w-32 rounded-full bg-brand-red sm:w-44 lg:mt-4 lg:h-[6px] lg:w-[210px]"
          style={{ animationDelay: "140ms" }}
        />
        <p
          className="mt-4 max-w-3xl font-heading text-[17px] leading-snug font-semibold text-about-heading/95 sm:text-[23px] lg:text-[32px]"
          style={{ animation: "kbg-fade-up 550ms var(--ease-out) 180ms both" }}
        >
          {banner.tagline}
        </p>
      </Container>

      {/* Layered transparent cutout stage: each object moves freely with zero rectangular box */}
      <div className="relative z-10 mx-auto mt-3 h-[170px] w-full max-w-[1280px] sm:mt-4 sm:h-[220px] lg:h-[265px]">
        {/* Layer 1: Megaphone (gently tilts) + pulsing FlashLines */}
        <div
          className="absolute bottom-2 left-[1%] z-20 w-[108px] sm:bottom-3 sm:left-[2%] sm:w-[155px] lg:bottom-4 lg:left-[3%] lg:w-[205px]"
          style={{
            transform: `translate3d(0, ${(-parallaxY * 0.45).toFixed(1)}px, 0)`,
            animation: "kbg-fade-up 550ms var(--ease-out) 60ms both",
          }}
        >
          <div className="motion-tilt-idle relative">
            <FlashLines className="motion-pulse-lines absolute -top-2 -right-3 z-30 h-7 w-7 sm:-top-3 sm:-right-4 sm:h-10 sm:w-10" />
            <Image
              src="/about/banner-megaphone.webp"
              alt={banner.megaphoneAlt}
              width={311}
              height={308}
              sizes="(max-width: 640px) 110px, (max-width: 1024px) 160px, 205px"
              priority
              className="h-auto w-full drop-shadow-[0_10px_18px_rgba(6,11,23,0.22)]"
            />
          </div>
        </div>

        {/* Layer 2: NEWS newspaper pile (center-left, slow float + parallax) */}
        <div
          className="absolute bottom-0 left-[22%] z-20 w-[235px] sm:left-[24%] sm:w-[375px] lg:left-[23%] lg:w-[510px]"
          style={{
            transform: `translate3d(0, ${(parallaxY * 0.5).toFixed(1)}px, 0)`,
            animation: "kbg-fade-up 600ms var(--ease-out) 130ms both",
          }}
        >
          <Image
            src="/about/banner-news.webp"
            alt={banner.newspaperAlt}
            width={859}
            height={256}
            sizes="(max-width: 640px) 240px, (max-width: 1024px) 380px, 510px"
            priority
            className="motion-float-slow h-auto w-full drop-shadow-[0_12px_20px_rgba(6,11,23,0.24)]"
          />
        </div>

        {/* Layer 3: Editorial laptop (right rear layer, gentle float) */}
        <div
          className="absolute right-[1%] bottom-1 z-10 w-[135px] sm:right-[2%] sm:bottom-2 sm:w-[205px] lg:right-[3%] lg:bottom-2 lg:w-[270px]"
          style={{
            transform: `translate3d(0, ${(-parallaxY * 0.35).toFixed(1)}px, 0)`,
            animation: "kbg-fade-up 600ms var(--ease-out) 200ms both",
          }}
        >
          <Image
            src="/about/banner-laptop.webp"
            alt={banner.laptopAlt}
            width={370}
            height={295}
            sizes="(max-width: 640px) 135px, (max-width: 1024px) 205px, 270px"
            priority
            className="motion-float-slow h-auto w-full drop-shadow-[0_12px_22px_rgba(6,11,23,0.25)]"
          />
        </div>

        {/* Layer 4: DSLR photojournalism camera (sits slightly overlapping left edge of laptop) */}
        <div
          className="absolute right-[18%] bottom-1 z-20 w-[125px] sm:right-[19%] sm:bottom-2 sm:w-[195px] lg:right-[20%] lg:bottom-2 lg:w-[255px]"
          style={{
            transform: `translate3d(0, ${(parallaxY * 0.8).toFixed(1)}px, 0)`,
            animation: "kbg-fade-up 600ms var(--ease-out) 260ms both",
          }}
        >
          <Image
            src="/about/banner-camera.webp"
            alt={banner.cameraAlt}
            width={362}
            height={197}
            sizes="(max-width: 640px) 125px, (max-width: 1024px) 195px, 255px"
            priority
            className="motion-float h-auto w-full drop-shadow-[0_14px_22px_rgba(6,11,23,0.3)]"
          />
        </div>
      </div>

      {/* Bottom edge seam blend into page background */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-30 h-5 bg-gradient-to-b from-transparent to-about-page lg:h-7"
      />
    </section>
  );
}
