import { HERO_SIDE_CARD_COUNT } from "@/lib/constants";
import {
  getCachedHeroArticles,
  getCachedHeroSideArticles,
  getCachedLatestArticles,
  HERO_SIDE_FALLBACK_LIMIT,
} from "@/services/cachedContent";
import { resolveHeroSlides } from "./heroSlider.utils";
import { HeroSlider } from "./HeroSlider";

export async function HeroSection() {
  const [featured, sideCandidates, latestFallback] = await Promise.all([
    getCachedHeroArticles(),
    getCachedHeroSideArticles(),
    getCachedLatestArticles(HERO_SIDE_FALLBACK_LIMIT),
  ]);

  const slides = resolveHeroSlides(featured, latestFallback);
  const slideIds = new Set(slides.map((slide) => slide.id));

  const sideArticles =
    featured.length > 0
      ? sideCandidates
      : latestFallback
          .filter((article) => !slideIds.has(article.id))
          .slice(0, HERO_SIDE_CARD_COUNT);

  return <HeroSlider slides={slides} sideArticles={sideArticles} />;
}
