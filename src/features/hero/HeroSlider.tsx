"use client";

import { Container } from "@/components/ui/Container";
import { useLocale, useMessages } from "@/i18n/context";
import { localized } from "@/i18n/localized";
import { formatMessage } from "@/i18n/messages";
import type { Article } from "@/types";
import { deriveHeroSecondaryCards } from "./heroSlider.utils";
import { HeroBackground } from "./HeroBackground";
import { HeroContent } from "./HeroContent";
import { HeroNextCard } from "./HeroNextCard";
import { HeroPagination } from "./HeroPagination";
import { HeroSideCards } from "./HeroSideCards";
import { useHeroSlider } from "./useHeroSlider";

interface HeroSliderProps {
  slides: readonly Article[];
  extraPool?: readonly Article[];
  sideArticles?: readonly Article[];
  autoplay?: boolean;
  intervalMs?: number;
}

export function HeroSlider({
  slides,
  extraPool = [],
  sideArticles: legacySideArticles,
  autoplay = true,
  intervalMs = 6000,
}: HeroSliderProps) {
  const { locale } = useLocale();
  const messages = useMessages();
  const { activeIndex, nextIndex, goTo, goNext, containerProps } = useHeroSlider({
    totalSlides: slides.length,
    autoPlay: autoplay,
    autoPlayIntervalMs: intervalMs,
  });

  if (slides.length === 0) {
    return null;
  }

  const activeSlide = slides[activeIndex];
  const derived = deriveHeroSecondaryCards(slides, activeIndex, extraPool);
  const nextSlide = derived.nextSlide;
  const resolvedSideArticles =
    derived.sideArticles.length > 0
      ? derived.sideArticles
      : (legacySideArticles ?? []).filter((item) => item.id !== activeSlide.id).slice(0, 3);
  const activeLocalized = localized(activeSlide, locale);

  return (
    <section
      aria-roledescription="carousel"
      aria-label={messages.hero.carouselAria}
      tabIndex={0}
      {...containerProps}
      className="relative overflow-hidden bg-bg pt-4 pb-10 focus:outline-none md:pt-6 lg:-mt-[138px] lg:flex lg:min-h-[clamp(740px,100svh,860px)] lg:snap-start lg:flex-col lg:justify-center lg:pt-[180px] lg:pb-10"
    >
      {/* Single Responsive Hero Background behind Hero */}
      <HeroBackground slides={slides} activeIndex={activeIndex} nextIndex={nextIndex} />

      {/* Screen-reader slide announcement */}
      <p className="sr-only" aria-live="polite">
        {formatMessage(messages.hero.slideAnnouncement, {
          index: activeIndex + 1,
          total: slides.length,
          title: activeLocalized.title,
        })}
      </p>

      {/* Main Hero Grid */}
      <Container className="relative z-30 -mt-8 flex flex-1 flex-col justify-center gap-8 md:-mt-12 lg:mt-0 lg:flex-row lg:items-center lg:justify-between lg:gap-10">
        {/* Left Column: Story Content + Pagination + balanced Next Preview */}
        <div className="flex flex-col justify-center gap-6 lg:w-[50%] xl:w-[46%]">
          <div className="space-y-5">
            <HeroContent article={activeSlide} />
            <HeroPagination slides={slides} activeIndex={activeIndex} onSelect={goTo} />
          </div>

          <HeroNextCard nextArticle={nextSlide} onSelectNext={goNext} />
        </div>

        {/* Right Column: 1 Large Card + 2 Compact Cards derived dynamically */}
        <HeroSideCards articles={resolvedSideArticles} />
      </Container>
    </section>
  );
}
