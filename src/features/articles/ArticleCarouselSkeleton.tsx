import { Container } from "@/components/ui/Container";

export function ArticleCarouselSkeleton() {
  return (
    <section aria-label="Loading stories" className="py-10 md:py-14 lg:py-[var(--space-16)]">
      <Container>
        <div className="space-y-2">
          <div className="skeleton-shimmer h-9 w-48 rounded-thumb" />
          <div className="h-1 w-14 bg-brand-red/60" />
        </div>

        <div className="no-scrollbar mt-7 flex gap-5 overflow-hidden py-2 md:mt-10">
          {[1, 2, 3, 4].map((slot) => (
            <div
              key={slot}
              className="w-[74vw] shrink-0 overflow-hidden rounded-[var(--radius-card)] border border-border bg-surface sm:w-[280px] lg:w-[300px]"
            >
              <div className="skeleton-shimmer aspect-[16/10] w-full" />
              <div className="space-y-3 p-4">
                <div className="skeleton-shimmer h-4 w-5/6 rounded-pill" />
                <div className="skeleton-shimmer h-4 w-2/3 rounded-pill" />
                <div className="skeleton-shimmer h-3 w-20 rounded-pill" />
              </div>
            </div>
          ))}
        </div>
      </Container>
    </section>
  );
}
