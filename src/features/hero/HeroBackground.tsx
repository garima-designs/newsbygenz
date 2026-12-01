"use client";

import { SafeImage } from "@/components/ui/SafeImage";
import { cn } from "@/lib/utils";
import type { Article } from "@/types";

interface HeroBackgroundProps {
  slides: readonly Article[];
  activeIndex: number;
  nextIndex: number;
  variant: "desktop" | "mobile";
}

export function HeroBackground({ slides, activeIndex, nextIndex, variant }: HeroBackgroundProps) {
  const isDesktop = variant === "desktop";

  return (
    <div
      aria-hidden="true"
      className={cn(
        "pointer-events-none overflow-hidden bg-bg",
        isDesktop
          ? "absolute inset-0 hidden lg:block"
          : "relative aspect-[4/5] max-h-[60svh] w-full md:aspect-[16/9] md:max-h-none lg:hidden"
      )}
    >
      {slides.map((slide, index) => {
        const isActive = index === activeIndex;
        const isNext = index === nextIndex && nextIndex !== activeIndex;

        // Mount active, first, and next slide so the upcoming slide image is preloaded.
        if (!isActive && !isNext && index !== 0) {
          return null;
        }

        const { x, y } = slide.heroImage.focalPoint;

        return (
          <div
            key={slide.id}
            className={cn(
              "absolute inset-0 transition-opacity duration-300 motion-reduce:transition-none",
              isActive ? "z-10 opacity-100" : "z-0 opacity-0"
            )}
          >
            <SafeImage
              src={slide.heroImage.src}
              alt={slide.heroImage.alt}
              fill
              priority={index === 0}
              loading={index === 0 ? undefined : "eager"}
              sizes="100vw"
              className="object-cover"
              style={{ objectPosition: `${x}% ${y}%` }}
            />
          </div>
        );
      })}

      {/* Atmospheric Theme Overlays */}
      {isDesktop && (
        <div
          className="absolute inset-0 z-20"
          style={{ backgroundImage: "var(--hero-fade-left)" }}
        />
      )}
      <div
        className="absolute inset-0 z-20"
        style={{ backgroundImage: "var(--hero-fade-bottom)" }}
      />
    </div>
  );
}
