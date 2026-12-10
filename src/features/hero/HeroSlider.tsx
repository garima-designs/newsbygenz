"use client";

import Link from "next/link";
import { Logo } from "@/components/brand/Logo";
import { Container } from "@/components/ui/Container";
import { getPillClassName } from "@/components/ui/Pill";
import { useSiteSettings } from "@/components/providers/SiteSettingsContext";
import { useLocale, useMessages } from "@/i18n/context";
import { filterArticlesForLocale, localized } from "@/i18n/localized";
import { formatMessage } from "@/i18n/messages";
import { cn } from "@/lib/utils";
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
  dbUnavailable?: boolean;
}

export function HeroSlider({
  slides: rawSlides,
  extraPool: rawExtraPool = [],
  sideArticles: legacySideArticles,
  autoplay = true,
  intervalMs = 6000,
  dbUnavailable = false,
}: HeroSliderProps) {
  const { locale } = useLocale();
  const { settings } = useSiteSettings();
  const messages = useMessages();
  const showEnglish = settings.showEnglishInHindiMode !== false;
  const slides = filterArticlesForLocale(rawSlides, locale, showEnglish);
  const extraPool = filterArticlesForLocale(rawExtraPool, locale, showEnglish);

  const { activeIndex, nextIndex, goTo, goNext, containerProps } = useHeroSlider({
    totalSlides: slides.length,
    autoPlay: autoplay,
    autoPlayIntervalMs: intervalMs,
  });
  const safeIndex = slides.length > 0 ? Math.min(activeIndex, slides.length - 1) : 0;

  if (slides.length === 0) {
    const emptyHindiOnly = locale === "hi" && rawSlides.length > 0 && !showEnglish;
    return (
      <section
        aria-label={messages.hero.carouselAria}
        className="relative overflow-hidden bg-gradient-to-br from-brand-blue/10 via-bg to-brand-red/10 py-14 lg:-mt-[138px] lg:pt-[200px] lg:pb-16"
      >
        <Container>
          <div className="mx-auto max-w-2xl rounded-card border border-border bg-surface-glass p-8 text-center shadow-glass backdrop-blur-glass sm:p-10">
            <Logo variant="primary" width={120} className="mx-auto" />
            <h1 className="mt-5 font-display text-3xl text-text uppercase sm:text-4xl">
              {dbUnavailable
                ? locale === "hi"
                  ? "डेटाबेस अस्थायी रूप से अनुपलब्ध है"
                  : "Newsroom Feed Temporarily Unavailable"
                : emptyHindiOnly
                  ? "इस समय कोई हिंदी प्रमुख कहानी उपलब्ध नहीं है"
                  : locale === "hi"
                    ? "ताज़ा खबरें जल्द आ रही हैं"
                    : "Fresh Stories Coming Soon"}
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-muted sm:text-base">
              {dbUnavailable
                ? locale === "hi"
                  ? "हम न्यूज़ सर्वर से पुनः जुड़ने का प्रयास कर रहे हैं। कृपया थोड़ी देर में पुनः प्रयास करें।"
                  : "We are having trouble reaching the editorial database right now. No cached demo copy is shown — please check back shortly."
                : emptyHindiOnly
                  ? "संपादकीय डेस्क द्वारा हिंदी संस्करण प्रकाशित होते ही यहाँ दिखाई देगा। अंग्रेज़ी कहानियां देखने के लिए ऊपर EN चुनें।"
                  : locale === "hi"
                    ? "संपादकीय डेस्क से अगली रिपोर्ट प्रकाशित होते ही यहाँ दिखाई देगी।"
                    : "Our newsroom is preparing the next dispatch. Published stories will appear here immediately."}
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link href="/about" className={getPillClassName("blue", "md")}>
                {locale === "hi" ? "हमारे बारे में" : "About Khabar By GenZ"}
              </Link>
              <Link href="/tips" className={getPillClassName("glass", "md")}>
                {locale === "hi" ? "टिप भेजें" : "Send a News Tip"}
              </Link>
            </div>
          </div>
        </Container>
      </section>
    );
  }

  const activeSlide = slides[safeIndex];
  const derived = deriveHeroSecondaryCards(slides, safeIndex, extraPool);
  const nextSlide = derived.nextSlide;
  const resolvedSideArticles =
    derived.sideArticles.length > 0
      ? derived.sideArticles
      : filterArticlesForLocale(legacySideArticles ?? [], locale, showEnglish)
          .filter((item) => item.id !== activeSlide.id)
          .slice(0, 3);
  const activeLocalized = localized(activeSlide, locale);
  const hasSideRail = resolvedSideArticles.length > 0;

  return (
    <section
      aria-roledescription="carousel"
      aria-label={messages.hero.carouselAria}
      tabIndex={0}
      {...containerProps}
      className="relative overflow-hidden bg-bg pt-4 pb-10 focus:outline-none md:pt-6 lg:-mt-[138px] lg:flex lg:min-h-[clamp(740px,100svh,860px)] lg:snap-start lg:flex-col lg:justify-center lg:pt-[180px] lg:pb-10"
    >
      {/* Single Responsive Hero Background behind Hero */}
      <HeroBackground slides={slides} activeIndex={safeIndex} nextIndex={nextIndex} />

      {/* Screen-reader slide announcement */}
      <p className="sr-only" aria-live="polite">
        {formatMessage(messages.hero.slideAnnouncement, {
          index: safeIndex + 1,
          total: slides.length,
          title: activeLocalized.title,
        })}
      </p>

      {/* Main Hero Grid */}
      <Container className="relative z-30 -mt-8 flex flex-1 flex-col justify-center gap-8 md:-mt-12 lg:mt-0 lg:flex-row lg:items-center lg:justify-between lg:gap-10">
        {/* Left Column: Story Content + Pagination + balanced Next Preview */}
        <div
          className={cn(
            "flex flex-col justify-center gap-6",
            hasSideRail ? "lg:w-[50%] xl:w-[46%]" : "max-w-3xl lg:w-[70%] xl:w-[62%]"
          )}
        >
          <div className="space-y-5">
            <HeroContent article={activeSlide} />
            <HeroPagination slides={slides} activeIndex={safeIndex} onSelect={goTo} />
          </div>

          <HeroNextCard nextArticle={nextSlide} onSelectNext={goNext} />
        </div>

        {/* Right Column: 1 Large Card + 2 Compact Cards derived dynamically */}
        {hasSideRail && <HeroSideCards articles={resolvedSideArticles} />}
      </Container>
    </section>
  );
}
