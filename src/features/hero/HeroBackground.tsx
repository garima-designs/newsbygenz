"use client";

import { SafeImage } from "@/components/ui/SafeImage";
import { cn } from "@/lib/utils";
import type { Article } from "@/types";

interface HeroBackgroundProps {
  slides: readonly Article[];
  activeIndex: number;
  nextIndex: number;
}

/**
 * Single responsive hero background canvas (full-bleed on lg+, 4:5/16:9 top band below lg).
 * Eliminates duplicate mobile/desktop preloaded `<img>` nodes while keeping exact `sizes="100vw"`.
 */
export function HeroBackground({ slides, activeIndex, nextIndex }: HeroBackgroundProps) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none relative z-0 aspect-[4/5] max-h-[60svh] w-full overflow-hidden bg-bg md:aspect-[16/9] md:max-h-none lg:absolute lg:inset-0 lg:aspect-auto lg:h-full lg:max-h-none"
    >
      {slides.map((slide, index) => {
        const isActive = index === activeIndex;
        const isNext = index === nextIndex && nextIndex !== activeIndex;

        // Mount active, first, and next slide so upcoming slide preloads without bloating DOM.
        if (!isActive && !isNext && index !== 0) {
          return null;
        }

        const { x, y } = slide.heroImage.focalPoint;

        return (
          <div
            key={slide.id}
            className={cn(
              "absolute inset-0 overflow-hidden transition-opacity duration-300 ease-out motion-reduce:transition-none",
              isActive ? "z-10 opacity-100" : "z-0 opacity-0"
            )}
          >
            <div className="h-full w-full scale-[1.08] blur-[10px] brightness-[0.82] contrast-[1.06] dark:brightness-[0.68]">
              <SafeImage
                src={slide.heroImage.src}
                alt={slide.heroImage.alt}
                fill
                priority={index === 0}
                loading={index === 0 ? undefined : "lazy"}
                placeholder={slide.heroImage.blurDataURL ? "blur" : undefined}
                blurDataURL={slide.heroImage.blurDataURL}
                sizes="100vw"
                className={cn("object-cover", isActive && "motion-ken-burns")}
                style={{ objectPosition: `${x}% ${y}%` }}
              />
            </div>
          </div>
        );
      })}

      {/* Layered Atmospheric Scrims (Left-to-Right + Bottom-to-Top) */}
      <div className="absolute inset-0 z-20" style={{ backgroundImage: "var(--hero-fade-left)" }} />
      <div
        className="absolute inset-0 z-20"
        style={{ backgroundImage: "var(--hero-fade-bottom)" }}
      />
    </div>
  );
}
