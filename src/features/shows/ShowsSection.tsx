import { ScreenSection } from "@/components/layout/ScreenSection";
import { Carousel } from "@/components/ui/Carousel";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { getMessages } from "@/i18n/messages";
import { getRequestLocale } from "@/i18n/server";
import { getCachedShows } from "@/services/cachedContent";
import type { Show } from "@/types";
import { ShowCard } from "./ShowCard";

interface ShowsSectionProps {
  tone?: "base" | "elevated";
  prefetchedShows?: readonly Show[];
}

export async function ShowsSection({ tone = "elevated", prefetchedShows }: ShowsSectionProps) {
  const [shows, locale] = await Promise.all([
    prefetchedShows ? Promise.resolve(prefetchedShows) : getCachedShows(),
    getRequestLocale(),
  ]);
  if (shows.length === 0) {
    return null;
  }
  const messages = getMessages(locale);

  return (
    <ScreenSection id="shows" ariaLabelledBy="shows-heading" tone={tone}>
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
        </div>
      </div>
    </ScreenSection>
  );
}
