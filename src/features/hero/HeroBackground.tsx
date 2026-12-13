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
 * Sharp editorial hero backdrop without CSS blur or global darkening overlays.
 * - "photo" (default): full-bleed cover with article focal point (default right-of-centre),
 *   using only left-edge scrim (clearing by 60%) + bottom NEXT strip scrim.
 * - "graphic": image framed sharp inside the right 60% with rounded corners and soft edge blend,
 *   keeping the left headline area completely clean for text-heavy graphics or infographics.
 */
export function HeroBackground({ slides, activeIndex, nextIndex }: HeroBackgroundProps) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none relative z-0 aspect-[4/3] max-h-[52svh] w-full overflow-hidden bg-[var(--hero-bg)] md:aspect-[16/9] md:max-h-none xl:absolute xl:inset-0 xl:aspect-auto xl:h-full xl:max-h-none"
    >
      {slides.map((slide, index) => {
        const isActive = index === activeIndex;
        const isNext = index === nextIndex && nextIndex !== activeIndex;

        if (!isActive && !isNext && index !== 0) {
          return null;
        }

        const x = slide.heroImage.focalPoint?.x ?? 60;
        const y = slide.heroImage.focalPoint?.y ?? 30;
        const isGraphic = slide.heroImageStyle === "graphic";

        return (
          <div
            key={slide.id}
            className={cn(
              "absolute inset-0 overflow-hidden transition-opacity duration-500 ease-[var(--ease-out)] motion-reduce:transition-none",
              isActive ? "z-10 opacity-100" : "z-0 opacity-0"
            )}
          >
            {isGraphic ? (
              <div className="hero-graphic-mask absolute inset-x-[var(--container-gutter)] top-3 bottom-3 overflow-hidden rounded-[var(--radius-card)] border border-border/40 bg-bg-elevated shadow-glass xl:inset-y-6 xl:right-[var(--container-gutter)] xl:left-auto xl:w-[55%]">
                <SafeImage
                  src={slide.heroImage.src}
                  alt={slide.heroImage.alt}
                  fill
                  priority={index === 0}
                  loading={index === 0 ? "eager" : "lazy"}
                  fetchPriority={index === 0 ? "high" : undefined}
                  placeholder={slide.heroImage.blurDataURL ? "blur" : undefined}
                  blurDataURL={slide.heroImage.blurDataURL}
                  sizes="(max-width: 1023px) 94vw, 55vw"
                  className="object-cover"
                  style={{ objectPosition: `${x}% ${y}%` }}
                />
              </div>
            ) : (
              <div className="hero-photo-mask relative h-full w-full overflow-hidden xl:absolute xl:inset-y-0 xl:right-0 xl:left-auto xl:w-[62%]">
                <SafeImage
                  src={slide.heroImage.src}
                  alt={slide.heroImage.alt}
                  fill
                  priority={index === 0}
                  loading={index === 0 ? "eager" : "lazy"}
                  fetchPriority={index === 0 ? "high" : undefined}
                  placeholder={slide.heroImage.blurDataURL ? "blur" : undefined}
                  blurDataURL={slide.heroImage.blurDataURL}
                  sizes="(max-width: 1023px) 100vw, 62vw"
                  className="object-cover"
                  style={{ objectPosition: `${x}% ${y}%` }}
                />
                {/* Mobile bottom fade into page when stacked; desktop stays 100% sharp with edge mask only */}
                <div
                  className="pointer-events-none absolute inset-0 z-20 xl:hidden"
                  style={{ backgroundImage: "var(--hero-fade-bottom)" }}
                />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
