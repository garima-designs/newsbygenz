"use client";

import { useMessages } from "@/i18n/context";

/**
 * Full-bleed slow editorial marquee ticker showcasing Khabar By GenZ's core voice phrases.
 * Pauses smoothly on hover and renders statically when `prefers-reduced-motion` is enabled.
 */
export function AboutMarquee() {
  const { about } = useMessages();
  const { marquee } = about;

  return (
    <div
      role="region"
      aria-label={marquee.ariaLabel}
      className="group overflow-hidden border-y border-border bg-brand-blue py-3.5 text-on-brand dark:bg-surface"
    >
      <div className="animate-about-marquee flex w-max items-center motion-reduce:w-full motion-reduce:animate-none motion-reduce:flex-wrap motion-reduce:justify-center motion-reduce:gap-y-2 motion-reduce:px-4">
        {[0, 1].map((loopIndex) => (
          <ul
            key={loopIndex}
            aria-hidden={loopIndex === 1}
            className={
              loopIndex === 1
                ? "flex shrink-0 items-center gap-8 pr-8 motion-reduce:hidden"
                : "flex shrink-0 items-center gap-8 pr-8 motion-reduce:flex-wrap motion-reduce:justify-center motion-reduce:gap-x-6 motion-reduce:gap-y-1 motion-reduce:pr-0"
            }
          >
            {marquee.items.map((phrase, idx) => (
              <li
                key={`${loopIndex}-${idx}`}
                className="flex items-center gap-8 font-heading text-sm font-bold tracking-wider uppercase sm:text-base"
              >
                <span>{phrase}</span>
                <span aria-hidden="true" className="h-2 w-2 rounded-full bg-brand-yellow" />
              </li>
            ))}
          </ul>
        ))}
      </div>
    </div>
  );
}
