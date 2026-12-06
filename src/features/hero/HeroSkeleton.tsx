import { Container } from "@/components/ui/Container";

export function HeroSkeleton() {
  return (
    <section
      aria-label="Loading featured stories"
      className="relative overflow-hidden bg-bg pb-10 lg:-mt-[138px] lg:min-h-[clamp(760px,100svh,880px)] lg:pt-[152px]"
    >
      <div className="skeleton-shimmer aspect-[4/5] max-h-[60svh] w-full bg-surface md:aspect-[16/9] md:max-h-none lg:hidden" />
      <Container className="flex flex-col gap-8 pt-6 lg:flex-row lg:items-stretch lg:justify-between lg:pt-0">
        <div className="flex flex-col justify-between gap-6 lg:w-[50%] xl:w-[44%]">
          <div className="space-y-5">
            <div className="skeleton-shimmer h-4 w-20 rounded-pill bg-surface-glass" />
            <div className="space-y-2.5">
              <div className="skeleton-shimmer h-14 w-5/6 rounded-thumb bg-surface-glass" />
              <div className="skeleton-shimmer h-14 w-4/5 rounded-thumb bg-surface-glass" />
              <div className="skeleton-shimmer h-14 w-2/3 rounded-thumb bg-surface-glass" />
            </div>
            <div className="flex items-center gap-3">
              <div className="skeleton-shimmer h-4 w-20 rounded-pill bg-surface-glass" />
              <div className="skeleton-shimmer h-7 w-7 rounded-full bg-surface-glass" />
              <div className="skeleton-shimmer h-4 w-28 rounded-pill bg-surface-glass" />
            </div>
            <div className="flex gap-2.5">
              {[1, 2, 3, 4].map((slot) => (
                <div
                  key={slot}
                  className="skeleton-shimmer h-11 w-11 rounded-thumb bg-surface-glass md:h-9 md:w-9"
                />
              ))}
            </div>
          </div>
          <div className="skeleton-shimmer h-20 w-full max-w-[380px] rounded-card-sm border border-border bg-surface-glass" />
        </div>

        <div className="flex w-full flex-col gap-3.5 lg:w-[330px] xl:w-[384px]">
          <div className="skeleton-shimmer h-72 rounded-card border border-border bg-surface-glass" />
          <div className="skeleton-shimmer h-24 rounded-card border border-border bg-surface-glass" />
          <div className="skeleton-shimmer h-24 rounded-card border border-border bg-surface-glass" />
        </div>
      </Container>
    </section>
  );
}
