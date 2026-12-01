"use client";

import { Container } from "@/components/ui/Container";
import { useLocale, useMessages } from "@/i18n/context";
import { localized } from "@/i18n/localized";
import { formatMessage } from "@/i18n/messages";
import type { Article } from "@/types";
import { HeroBackground } from "./HeroBackground";
import { HeroContent } from "./HeroContent";
import { HeroNextCard } from "./HeroNextCard";
import { HeroPagination } from "./HeroPagination";
import { HeroSideCards } from "./HeroSideCards";
import { useHeroSlider } from "./useHeroSlider";

interface HeroSliderProps {
  slides: readonly Article[];
  sideArticles: readonly Article[];
}

export function HeroSlider({ slides, sideArticles }: HeroSliderProps) {
  const { locale } = useLocale();
  const messages = useMessages();
  const { activeIndex, nextIndex, goTo, goNext, containerProps } = useHeroSlider({
    totalSlides: slides.length,
  });

  if (slides.length === 0) {
    return null;
  }

  const activeSlide = slides[activeIndex];
  const nextSlide = slides.length > 1 ? slides[nextIndex] : undefined;
  const activeLocalized = localized(activeSlide, locale);

  return (
    <section
      aria-roledescription="carousel"
      aria-label={messages.hero.carouselAria}
      tabIndex={0}
      {...containerProps}
      className="relative overflow-hidden bg-bg pb-10 focus:outline-none lg:-mt-[138px] lg:flex lg:min-h-[clamp(760px,100svh,880px)] lg:snap-start lg:flex-col lg:justify-between lg:pt-[152px] lg:pb-8"
    >
      {/* Desktop Full-Bleed Background behind Header, CategoryNav & Hero */}
      <HeroBackground
        slides={slides}
        activeIndex={activeIndex}
        nextIndex={nextIndex}
        variant="desktop"
      />

      {/* Mobile & Tablet Top Hero Image */}
      <HeroBackground
        slides={slides}
        activeIndex={activeIndex}
        nextIndex={nextIndex}
        variant="mobile"
      />

      {/* Screen-reader slide announcement */}
      <p className="sr-only" aria-live="polite">
        {formatMessage(messages.hero.slideAnnouncement, {
          index: activeIndex + 1,
          total: slides.length,
          title: activeLocalized.title,
        })}
      </p>

      {/* Main Hero Grid */}
      <Container className="relative z-30 -mt-10 flex flex-1 flex-col justify-between gap-8 lg:mt-0 lg:flex-row lg:items-stretch lg:justify-between lg:gap-10">
        {/* Left Column: Story Content + Pagination + Next Preview */}
        <div className="flex flex-col justify-between gap-6 lg:w-[50%] xl:w-[44%]">
          <div className="space-y-5">
            <HeroContent article={activeSlide} />
            <HeroPagination slides={slides} activeIndex={activeIndex} onSelect={goTo} />
          </div>

          <HeroNextCard nextArticle={nextSlide} onSelectNext={goNext} />
        </div>

        {/* Right Column: 1 Large Card + 2 Compact Cards */}
        <HeroSideCards articles={sideArticles} />
      </Container>
    </section>
  );
}
