import { getRequestLocale } from "@/i18n/server";
import { getCachedHeroData } from "@/services/cachedContent";
import { HeroSlider } from "./HeroSlider";

export async function HeroSection() {
  const locale = await getRequestLocale();
  const { slides, extraPool, autoplay, intervalMs, dbUnavailable } =
    await getCachedHeroData(locale);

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
