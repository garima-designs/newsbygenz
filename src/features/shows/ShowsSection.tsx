import { SectionShell } from "@/components/layout/SectionShell";
import { Carousel } from "@/components/ui/Carousel";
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
    <SectionShell
      id="shows"
      variant={tone === "elevated" ? "tinted" : "default"}
      headingId="shows-heading"
      title={messages.sections.shows.title}
      subtitle={messages.sections.shows.subtitle}
      headerLayout="split"
    >
      <Carousel
        ariaLabel={messages.sections.shows.title}
        itemCount={shows.length}
        controlsPlacement="bottom-center"
        showDots
        trackClassName="md:gap-4"
      >
        {shows.map((show) => (
          <ShowCard key={show.id} show={show} />
        ))}
      </Carousel>
    </SectionShell>
  );
}
