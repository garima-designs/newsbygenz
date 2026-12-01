import { Container } from "@/components/ui/Container";

export function ArticleCarouselSkeleton() {
  return (
    <section
      aria-label="Loading stories"
      className="py-12 lg:flex lg:min-h-[calc(100svh-var(--header-height))] lg:flex-col lg:justify-center lg:py-20"
    >
      <Container>
        <div className="space-y-2">
          <div className="h-9 w-48 animate-pulse rounded-thumb bg-surface-glass motion-reduce:animate-none" />
          <div className="h-1 w-14 bg-brand-red/60" />
        </div>

        <div className="no-scrollbar mt-7 flex gap-4 overflow-hidden py-2 md:mt-10 md:gap-6">
          {[1, 2, 3, 4].map((slot) => (
            <div
              key={slot}
              className="w-[82vw] shrink-0 overflow-hidden rounded-card-sm border border-border bg-surface-glass sm:w-[280px] lg:w-[300px]"
            >
              <div className="aspect-[16/10] w-full animate-pulse bg-surface motion-reduce:animate-none" />
              <div className="space-y-3 p-5">
                <div className="h-4 w-5/6 animate-pulse rounded-pill bg-surface motion-reduce:animate-none" />
                <div className="h-4 w-2/3 animate-pulse rounded-pill bg-surface motion-reduce:animate-none" />
                <div className="h-3 w-20 animate-pulse rounded-pill bg-surface motion-reduce:animate-none" />
              </div>
            </div>
          ))}
        </div>
      </Container>
    </section>
  );
}
