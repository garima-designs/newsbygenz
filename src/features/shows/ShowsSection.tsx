import { ScreenSection } from "@/components/layout/ScreenSection";
import { Carousel } from "@/components/ui/Carousel";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { articlesRepository } from "@/services/articles.repository";
import { ShowCard } from "./ShowCard";

export async function ShowsSection() {
  const shows = await articlesRepository.getShows();

  if (shows.length === 0) return null;

  return (
    <ScreenSection id="shows" ariaLabelledBy="shows-heading" tone="elevated">
      <div className="flex flex-col gap-6 md:gap-8 lg:flex-row lg:items-center lg:gap-10">
        <div className="lg:w-[24%] lg:shrink-0">
          <SectionHeader
            title="SHOWS"
            subtitle="Original shows, real conversations, and new perspectives."
            headingId="shows-heading"
            layout="stacked"
          />
        </div>

        <div className="min-w-0 flex-1 lg:w-[76%]">
          <Carousel
            ariaLabel="Original shows"
            itemCount={shows.length}
            controlsPlacement="bottom-center"
            showDots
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
