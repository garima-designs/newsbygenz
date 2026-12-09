import { getCachedHeroData } from "@/services/cachedContent";
import { HeroSlider } from "./HeroSlider";

export async function HeroSection() {
  const { slides, extraPool, autoplay, intervalMs, dbUnavailable } = await getCachedHeroData();

  return (
    <HeroSlider
      slides={slides}
      extraPool={extraPool}
      autoplay={autoplay}
      intervalMs={intervalMs}
      dbUnavailable={dbUnavailable}
    />
  );
}
