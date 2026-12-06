import { Container } from "@/components/ui/Container";

export function ShowsSkeleton() {
  return (
    <section
      aria-label="Loading shows"
      className="bg-bg-elevated py-12 lg:flex lg:min-h-[calc(100svh-var(--header-height))] lg:flex-col lg:justify-center lg:py-20"
    >
      <Container>
        <div className="flex flex-col gap-6 md:gap-8 lg:flex-row lg:items-center lg:gap-10">
          <div className="space-y-3 lg:w-[24%] lg:shrink-0">
            <div className="skeleton-shimmer h-10 w-36 rounded-thumb bg-surface-glass" />
            <div className="h-1 w-14 bg-brand-red/60" />
            <div className="skeleton-shimmer h-12 w-full rounded-thumb bg-surface-glass" />
          </div>

          <div className="no-scrollbar flex min-w-0 flex-1 gap-4 overflow-hidden py-2 md:gap-6 lg:w-[76%]">
            {[1, 2, 3].map((slot) => (
              <div
                key={slot}
                className="skeleton-shimmer aspect-[3/4.6] w-[82vw] shrink-0 rounded-card border border-border bg-surface-glass sm:w-[270px] lg:w-[296px] xl:w-[300px]"
              />
            ))}
          </div>
        </div>
      </Container>
    </section>
  );
}
