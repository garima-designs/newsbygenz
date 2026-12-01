import { SafeImage } from "@/components/ui/SafeImage";
import type { Show } from "@/types";

interface ShowCardProps {
  show: Show;
}

export function ShowCard({ show }: ShowCardProps) {
  return (
    <article
      className="group relative aspect-[3/4.6] w-[82vw] shrink-0 snap-start overflow-hidden rounded-card border border-border shadow-card transition-transform duration-200 hover:-translate-y-1 motion-reduce:transition-none motion-reduce:hover:translate-y-0 sm:w-[270px] lg:w-[296px] xl:w-[300px]"
      style={{ backgroundImage: `var(--${show.gradient})` }}
    >
      <SafeImage
        src={show.coverImage}
        alt={show.title}
        fill
        loading="lazy"
        sizes="(max-width: 640px) 82vw, (max-width: 1024px) 270px, 300px"
        className="object-cover opacity-85 transition-transform duration-300 group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
      />

      <div
        aria-hidden="true"
        className="absolute inset-0 z-10"
        style={{ backgroundImage: "var(--show-overlay-bottom)" }}
      />

      <div className="relative z-20 flex h-full items-end p-5">
        <h3 className="font-heading text-xl leading-[1.08] font-bold text-on-brand">
          {show.title}
        </h3>
      </div>
    </article>
  );
}
