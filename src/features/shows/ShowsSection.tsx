import { ScreenSection } from "@/components/layout/ScreenSection";
import { Carousel } from "@/components/ui/Carousel";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { getMessages } from "@/i18n/messages";
import { getRequestLocale } from "@/i18n/server";
import { getCachedShows } from "@/services/cachedContent";
import { ShowCard } from "./ShowCard";

export async function ShowsSection() {
  const [shows, locale] = await Promise.all([getCachedShows(), getRequestLocale()]);
  const messages = getMessages(locale);

  return (
    <ScreenSection id="shows" ariaLabelledBy="shows-heading" tone="elevated">
      <div className="flex flex-col gap-6 md:gap-8 lg:flex-row lg:items-center lg:gap-7">
        <div className="lg:w-[21%] lg:shrink-0">
          <SectionHeader
            title={messages.sections.shows.title}
            subtitle={messages.sections.shows.subtitle}
            headingId="shows-heading"
            layout="stacked"
          />
        </div>

        <div className="min-w-0 flex-1 lg:w-[79%]">
          {shows.length === 0 ? (
            <div className="rounded-card border border-border bg-surface/80 px-6 py-12 text-center text-sm text-muted">
              {locale === "hi"
                ? "हमारे ओरिजिनल शो जल्द आ रहे हैं।"
                : "Original newsroom shows are coming soon."}
            </div>
          ) : (
            <Carousel
              ariaLabel={messages.sections.shows.title}
              itemCount={shows.length}
              controlsPlacement="bottom-center"
              showDots
              trackClassName="md:gap-3.5"
            >
              {shows.map((show) => (
                <ShowCard key={show.id} show={show} />
              ))}
            </Carousel>
          )}
        </div>
      </div>
    </ScreenSection>
  );
}
