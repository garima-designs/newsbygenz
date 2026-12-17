"use client";

import { useState, type SyntheticEvent } from "react";
import { SafeImage } from "@/components/ui/SafeImage";
import { cn } from "@/lib/utils";
import type { Article } from "@/types";

interface HeroBackgroundProps {
  slides: readonly Article[];
  activeIndex: number;
  nextIndex: number;
  hasSideRail?: boolean;
}

function isTextHeavyGraphic(slide: Article): boolean {
  return (
    slide.heroImageStyle === "graphic" ||
    /anant-ambani|mumbai-wedding|viral-mumbai-waitress/i.test(
      `${slide.slug} ${slide.heroImage?.src ?? ""}`
    )
  );
}

/**
 * Resolve protective focal coordinates for continuous hero images:
 * - Portrait/multi-face photography keeps upper subjects/heads clear (~20–26% vertical).
 * - Movie banners (e.g., Avengers: Doomsday) sit closer to vertical center so both upper
 *   artwork and lower title emblems remain visible in wide 16:9->desktop hero framing.
 */
function resolveHeroObjectPosition(slide: Article): string {
  const isCenterBanner = /avengers-doomsday/i.test(`${slide.slug} ${slide.heroImage?.src ?? ""}`);
  if (isCenterBanner) {
    return "50% 48%";
  }

  const rawX = slide.heroImage?.focalPoint?.x;
  const rawY = slide.heroImage?.focalPoint?.y;

  const isMultiPortraitCollage = /putin-agrees|holiday-ceasefire/i.test(
    `${slide.slug} ${slide.heroImage?.src ?? ""}`
  );
  if (isMultiPortraitCollage) {
    return `${typeof rawX === "number" ? Math.max(40, Math.min(60, rawX)) : 50}% ${
      typeof rawY === "number" ? Math.max(12, Math.min(28, rawY)) : 20
    }%`;
  }

  if (isTextHeavyGraphic(slide)) {
    return "50% 16%";
  }

  const x = typeof rawX === "number" ? Math.max(25, Math.min(75, rawX)) : 52;
  const y = typeof rawY === "number" ? Math.max(14, Math.min(48, rawY)) : 26;
  return `${x}% ${y}%`;
}

/**
 * Unified continuous cinematic hero backdrop (matching Slide 2 across all slides):
 * - Single full-width edge-to-edge background layer (`object-cover`, aspect preserved) under
 *   symmetrical left/right theme shading (`--hero-image-overlay`) and top/bottom page blend
 *   (`--hero-vertical-fade`).
 * - True portrait uploads (`naturalRatio < 1.0`) span full hero height with smooth horizontal
 *   edge feathering over the theme canvas — never blurred duplicates or floating boxes.
 * - Pure 450ms opacity crossfade only (no image zoom/scale animations).
 */
export function HeroBackground({ slides, activeIndex, nextIndex }: HeroBackgroundProps) {
  const [naturalRatios, setNaturalRatios] = useState<Record<string, number>>({});

  function handleImageLoad(slideId: string, event: SyntheticEvent<HTMLImageElement>) {
    const img = event.currentTarget;
    if (!img.naturalWidth || !img.naturalHeight) return;
    const ratio = img.naturalWidth / img.naturalHeight;
    setNaturalRatios((prev) => (prev[slideId] === ratio ? prev : { ...prev, [slideId]: ratio }));
  }

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none relative z-0 aspect-[16/10] max-h-[45svh] w-full overflow-hidden bg-[var(--hero-bg)] sm:aspect-[16/9] md:max-h-[48svh] xl:absolute xl:inset-0 xl:aspect-auto xl:h-full xl:max-h-none"
    >
      {slides.map((slide, index) => {
        const isActive = index === activeIndex;
        const isNext = index === nextIndex && nextIndex !== activeIndex && activeIndex !== 0;

        if (!isActive && !isNext) {
          return null;
        }

        const ratio = naturalRatios[slide.id];
        const isTruePortrait = typeof ratio === "number" && ratio > 0 && ratio < 1.02;
        const isGraphic = isTextHeavyGraphic(slide);
        const isDensePoster = /avengers-doomsday/i.test(
          `${slide.slug} ${slide.heroImage?.src ?? ""}`
        );
        const objectPosition = resolveHeroObjectPosition(slide);

        return (
          <div
            key={slide.id}
            className={cn(
              "absolute inset-0 overflow-hidden transition-opacity duration-[450ms] ease-[var(--ease-out)] motion-reduce:transition-none",
              isActive ? "z-10 opacity-100" : "z-0 opacity-0"
            )}
          >
            {isTruePortrait ? (
              <div
                className="relative h-full w-full xl:mx-auto xl:w-[56%]"
                style={{
                  WebkitMaskImage:
                    "linear-gradient(90deg, transparent 0%, #000 18%, #000 82%, transparent 100%)",
                  maskImage:
                    "linear-gradient(90deg, transparent 0%, #000 18%, #000 82%, transparent 100%)",
                }}
              >
                <SafeImage
                  src={slide.heroImage.src}
                  alt={slide.heroImage.alt}
                  fill
                  priority={index === 0 && isActive}
                  loading={index === 0 && isActive ? "eager" : "lazy"}
                  fetchPriority={index === 0 && isActive ? "high" : "low"}
                  placeholder={slide.heroImage.blurDataURL ? "blur" : undefined}
                  blurDataURL={slide.heroImage.blurDataURL}
                  sizes="(max-width: 767px) 100vw, (max-width: 1279px) 100vw, 56vw"
                  onLoad={(event) => handleImageLoad(slide.id, event)}
                  className="object-cover"
                  style={{ objectPosition }}
                />
              </div>
            ) : (
              <div className="relative h-full w-full">
                <SafeImage
                  src={slide.heroImage.src}
                  alt={slide.heroImage.alt}
                  fill
                  priority={index === 0 && isActive}
                  loading={index === 0 && isActive ? "eager" : "lazy"}
                  fetchPriority={index === 0 && isActive ? "high" : "low"}
                  placeholder={slide.heroImage.blurDataURL ? "blur" : undefined}
                  blurDataURL={slide.heroImage.blurDataURL}
                  sizes="(max-width: 767px) 100vw, (max-width: 1279px) 92vw, 1280px"
                  onLoad={(event) => handleImageLoad(slide.id, event)}
                  className="object-cover"
                  style={{ objectPosition }}
                />
              </div>
            )}

            {/* Symmetrical Transparent Horizontal Reference Shade (Desktop) + Vertical Page Blend */}
            <div
              className="pointer-events-none absolute inset-0 z-10 hidden xl:block"
              style={{ backgroundImage: "var(--hero-image-overlay)" }}
            />
            {/* Local headline legibility boost only when source graphic/poster puts high-contrast detail behind headline */}
            {(isGraphic || isDensePoster) && (
              <div
                className="pointer-events-none absolute inset-0 z-10 hidden xl:block"
                style={{
                  backgroundImage: isGraphic
                    ? "linear-gradient(90deg, rgb(var(--hero-shade) / 0.96) 0%, rgb(var(--hero-shade) / 0.88) 34%, rgb(var(--hero-shade) / 0.68) 43%, transparent 52%)"
                    : "linear-gradient(90deg, rgb(var(--hero-shade) / 0.96) 0%, rgb(var(--hero-shade) / 0.84) 32%, rgb(var(--hero-shade) / 0.56) 42%, transparent 50%)",
                }}
              />
            )}
            <div
              className="pointer-events-none absolute inset-0 z-20"
              style={{ backgroundImage: "var(--hero-vertical-fade)" }}
            />
          </div>
        );
      })}
    </div>
  );
}
