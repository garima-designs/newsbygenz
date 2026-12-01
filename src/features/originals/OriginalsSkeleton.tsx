import { Container } from "@/components/ui/Container";

export function OriginalsSkeleton() {
  return (
    <section
      aria-label="Loading originals"
      className="section-inverted bg-bg py-11 text-text md:py-12 lg:flex lg:min-h-[calc(100svh-var(--header-height))] lg:flex-col lg:justify-center lg:py-20"
    >
      <Container>
        <div className="flex items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="h-9 w-44 animate-pulse rounded-thumb bg-surface-glass motion-reduce:animate-none" />
            <div className="h-1 w-14 bg-brand-red/60" />
          </div>
          <div className="h-10 w-40 animate-pulse rounded-pill bg-surface-glass motion-reduce:animate-none" />
        </div>

        <div className="no-scrollbar mt-7 flex gap-4 overflow-hidden py-2 md:mt-10 md:gap-6">
          {[1, 2].map((slot) => (
            <div
              key={slot}
              className="aspect-video w-[82vw] shrink-0 animate-pulse rounded-video border border-border bg-surface-glass motion-reduce:animate-none sm:w-[460px] lg:w-[560px]"
            />
          ))}
        </div>
      </Container>
    </section>
  );
}
