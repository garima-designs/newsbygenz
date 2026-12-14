import { Container } from "@/components/ui/Container";

export function ShowsSkeleton() {
  return (
    <section
      aria-label="Loading shows"
      className="bg-bg-elevated py-10 md:py-14 lg:py-[var(--space-16)]"
    >
      <Container>
        <div className="flex flex-col gap-6 md:gap-8 lg:flex-row lg:items-center lg:gap-10">
          <div className="space-y-3 lg:w-[24%] lg:shrink-0">
            <div className="skeleton-shimmer h-10 w-36 rounded-thumb" />
            <div className="h-1 w-14 bg-brand-red/60" />
            <div className="skeleton-shimmer h-12 w-full rounded-thumb" />
          </div>

          <div className="no-scrollbar flex min-w-0 flex-1 gap-4 overflow-hidden py-2">
            {[1, 2, 3, 4, 5].map((slot) => (
              <div
                key={slot}
                className="skeleton-shimmer aspect-[9/16] w-[52vw] shrink-0 rounded-[var(--radius-showcase)] border border-border sm:w-[210px] lg:w-[230px]"
              />
            ))}
          </div>
        </div>
      </Container>
    </section>
  );
}
