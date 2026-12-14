import { Container } from "@/components/ui/Container";

export function OriginalsSkeleton() {
  return (
    <section
      aria-label="Loading originals"
      className="section-inverted bg-bg py-10 text-text md:py-14 lg:py-[var(--space-16)]"
    >
      <Container>
        <div className="flex items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="skeleton-shimmer h-9 w-44 rounded-thumb" />
            <div className="h-1 w-14 bg-brand-red/60" />
          </div>
          <div className="skeleton-shimmer h-10 w-40 rounded-pill" />
        </div>

        <div className="no-scrollbar mt-7 flex gap-5 overflow-hidden py-2 md:mt-10">
          {[1, 2].map((slot) => (
            <div
              key={slot}
              className="skeleton-shimmer aspect-[3/2] w-[82vw] shrink-0 rounded-[var(--radius-showcase)] border border-border sm:w-[460px] lg:w-[560px]"
            />
          ))}
        </div>
      </Container>
    </section>
  );
}
