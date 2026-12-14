import { Container } from "@/components/ui/Container";

export function HeroSkeleton() {
  return (
    <section
      aria-label="Loading featured stories"
      className="relative overflow-hidden bg-bg pb-6 md:pb-8 xl:flex xl:min-h-[600px] xl:flex-col xl:py-6"
    >
      <div className="skeleton-shimmer aspect-[16/10] max-h-[45svh] w-full sm:aspect-[16/9] md:max-h-[48svh] xl:hidden" />
      <Container className="flex flex-1 flex-col justify-between gap-6 pt-4 xl:min-h-[560px] xl:flex-row xl:items-stretch xl:justify-between xl:pt-0">
        <div className="flex flex-col justify-between gap-6 xl:w-[43%]">
          <div className="space-y-5">
            <div className="skeleton-shimmer h-4 w-24 rounded-pill" />
            <div className="space-y-2.5">
              <div className="skeleton-shimmer h-12 w-5/6 rounded-thumb" />
              <div className="skeleton-shimmer h-12 w-4/5 rounded-thumb" />
              <div className="skeleton-shimmer h-12 w-2/3 rounded-thumb" />
            </div>
            <div className="flex items-center gap-3">
              <div className="skeleton-shimmer h-4 w-20 rounded-pill" />
              <div className="skeleton-shimmer h-7 w-7 rounded-full" />
              <div className="skeleton-shimmer h-4 w-28 rounded-pill" />
            </div>
            <div className="flex gap-2.5">
              {[1, 2, 3, 4].map((slot) => (
                <div key={slot} className="skeleton-shimmer h-10 w-10 rounded-thumb" />
              ))}
            </div>
          </div>
          <div className="skeleton-shimmer h-20 w-full max-w-[380px] rounded-card-sm border border-border" />
        </div>

        <div className="hidden w-full flex-col gap-3.5 xl:flex xl:w-[clamp(350px,29%,460px)]">
          <div className="skeleton-shimmer h-72 rounded-card border border-border" />
          <div className="skeleton-shimmer h-24 rounded-card border border-border" />
          <div className="skeleton-shimmer h-24 rounded-card border border-border" />
        </div>
      </Container>
    </section>
  );
}
