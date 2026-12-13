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
      className="pointer-events-none relative z-0 aspect-[4/5] max-h-[58svh] w-full overflow-hidden bg-bg md:aspect-[16/9] md:max-h-none lg:absolute lg:inset-0 lg:aspect-auto lg:h-full lg:max-h-none"
    >
      {slides.map((slide, index) => {
        const isActive = index === activeIndex;
        const isNext = index === nextIndex && nextIndex !== activeIndex;

        if (!isActive && !isNext && index !== 0) {
          return null;
        }

        const x = slide.heroImage.focalPoint?.x ?? 64;
        const y = slide.heroImage.focalPoint?.y ?? 42;
        const isGraphic = slide.heroImageStyle === "graphic";

        return (
          <div
            key={slide.id}
            className={cn(
              "absolute inset-0 overflow-hidden transition-opacity duration-300 ease-out motion-reduce:transition-none",
              isActive ? "z-10 opacity-100" : "z-0 opacity-0"
            )}
          >
            {isGraphic ? (
              <div
                className="absolute inset-x-[var(--container-gutter)] top-3 bottom-3 overflow-hidden rounded-[var(--radius-card)] border border-border/50 bg-bg-elevated shadow-glass lg:inset-y-[156px] lg:right-[var(--container-gutter)] lg:bottom-6 lg:left-[42%]"
                style={{
                  maskImage:
                    "linear-gradient(90deg, transparent 0%, #000 12%, #000 100%)",
                  WebkitMaskImage:
                    "linear-gradient(90deg, transparent 0%, #000 12%, #000 100%)",
                }}
              >
                <SafeImage
                  src={slide.heroImage.src}
                  alt={slide.heroImage.alt}
                  fill
                  priority={index === 0}
                  loading={index === 0 ? undefined : "lazy"}
                  placeholder={slide.heroImage.blurDataURL ? "blur" : undefined}
                  blurDataURL={slide.heroImage.blurDataURL}
                  sizes="(max-width: 1024px) 94vw, 60vw"
                  className="object-cover"
                  style={{ objectPosition: `${x}% ${y}%` }}
                />
              </div>
            ) : (
              <>
                <SafeImage
                  src={slide.heroImage.src}
                  alt={slide.heroImage.alt}
                  fill
                  priority={index === 0}
                  loading={index === 0 ? undefined : "lazy"}
                  placeholder={slide.heroImage.blurDataURL ? "blur" : undefined}
                  blurDataURL={slide.heroImage.blurDataURL}
                  sizes="100vw"
                  className="object-cover"
                  style={{ objectPosition: `${x}% ${y}%` }}
                />
                {/* Left scrim ONLY on desktop (right 40% completely untouched); bottom fade for NEXT strip */}
                <div
                  className="absolute inset-0 z-20 hidden lg:block"
                  style={{ backgroundImage: "var(--hero-fade-left)" }}
                />
                <div
                  className="absolute inset-0 z-20"
                  style={{ backgroundImage: "var(--hero-fade-bottom)" }}
                />
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}
