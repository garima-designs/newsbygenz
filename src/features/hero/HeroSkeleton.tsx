import { Container } from "@/components/ui/Container";

export function HeroSkeleton() {
  return (
    <section
      aria-label="Loading featured stories"
      className="relative overflow-hidden bg-bg pb-10 lg:-mt-[138px] lg:min-h-[clamp(760px,100svh,880px)] lg:pt-[152px]"
    >
      <div className="aspect-[4/5] max-h-[60svh] w-full animate-pulse bg-surface motion-reduce:animate-none md:aspect-[16/9] md:max-h-none lg:hidden" />
      <Container className="flex flex-col gap-8 pt-6 lg:flex-row lg:items-stretch lg:justify-between lg:pt-0">
        <div className="flex flex-col justify-between gap-6 lg:w-[50%] xl:w-[44%]">
          <div className="space-y-5">
            <div className="h-4 w-20 animate-pulse rounded-pill bg-surface-glass motion-reduce:animate-none" />
            <div className="space-y-2.5">
              <div className="h-14 w-5/6 animate-pulse rounded-thumb bg-surface-glass motion-reduce:animate-none" />
              <div className="h-14 w-4/5 animate-pulse rounded-thumb bg-surface-glass motion-reduce:animate-none" />
              <div className="h-14 w-2/3 animate-pulse rounded-thumb bg-surface-glass motion-reduce:animate-none" />
            </div>
            <div className="flex items-center gap-3">
              <div className="h-4 w-20 animate-pulse rounded-pill bg-surface-glass motion-reduce:animate-none" />
              <div className="h-7 w-7 animate-pulse rounded-full bg-surface-glass motion-reduce:animate-none" />
              <div className="h-4 w-28 animate-pulse rounded-pill bg-surface-glass motion-reduce:animate-none" />
            </div>
            <div className="flex gap-2.5">
              {[1, 2, 3, 4].map((slot) => (
                <div
                  key={slot}
                  className="h-11 w-11 animate-pulse rounded-thumb bg-surface-glass motion-reduce:animate-none md:h-9 md:w-9"
                />
              ))}
            </div>
          </div>
          <div className="h-20 w-full max-w-[380px] animate-pulse rounded-card-sm border border-border bg-surface-glass motion-reduce:animate-none" />
        </div>

        <div className="flex w-full flex-col gap-3.5 lg:w-[330px] xl:w-[384px]">
          <div className="h-72 animate-pulse rounded-card border border-border bg-surface-glass motion-reduce:animate-none" />
          <div className="h-24 animate-pulse rounded-card border border-border bg-surface-glass motion-reduce:animate-none" />
          <div className="h-24 animate-pulse rounded-card border border-border bg-surface-glass motion-reduce:animate-none" />
        </div>
      </Container>
    </section>
  );
}
