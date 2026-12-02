"use client";

import { useEffect, useState } from "react";
import { Container } from "@/components/ui/Container";
import { ABOUT_STATS } from "@/data/about.stats";
import { useReveal } from "@/hooks/useReveal";
import { useMessages } from "@/i18n/context";
import { cn } from "@/lib/utils";

interface AnimatedCounterProps {
  target: number;
  suffix: string;
  active: boolean;
  reducedMotion: boolean;
}

/**
 * Counts up smoothly once when revealed in the viewport.
 * Immediately outputs the final target value under `prefers-reduced-motion` (and SSR).
 */
export function AnimatedCounter({ target, suffix, active, reducedMotion }: AnimatedCounterProps) {
  const [displayValue, setDisplayValue] = useState(target);

  useEffect(() => {
    if (reducedMotion || !active) return;

    const startTime = performance.now();
    const duration = 850;
    let rafId = 0;

    const tick = (now: number) => {
      const progress = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayValue(Math.max(1, Math.round(eased * target)));
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [active, reducedMotion, target]);

  const renderedValue = reducedMotion ? target : displayValue;

  return (
    <span className="tabular-nums">
      {renderedValue}
      {suffix}
    </span>
  );
}

/**
 * Four-column "Khabar in Numbers" proof strip placed directly below Who We Are?.
 */
export function AboutCountersSection() {
  const { about } = useMessages();
  const { numbers } = about;
  const { ref, isRevealed, reducedMotion } = useReveal<HTMLElement>();

  return (
    <section
      ref={ref}
      aria-labelledby="about-numbers-heading"
      className="border-y border-border bg-bg-elevated py-14 md:py-24"
    >
      <Container>
        <div className="mb-8 text-center md:mb-10">
          <h2
            id="about-numbers-heading"
            className="font-display text-[32px] leading-[1.08] text-text sm:text-[42px]"
          >
            {numbers.heading}
          </h2>
          <span
            aria-hidden="true"
            className={cn(
              "mx-auto mt-3 block h-1 w-20 origin-center rounded-full bg-brand-red transition-transform duration-500 motion-reduce:transition-none",
              isRevealed ? "scale-x-100" : "scale-x-0"
            )}
          />
          <p className="mt-3 font-sans text-sm text-muted sm:text-base">{numbers.subheading}</p>
        </div>

        <div className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
          {ABOUT_STATS.map((stat, idx) => {
            const copy = numbers.items[stat.id];
            return (
              <div
                key={stat.id}
                style={{ transitionDelay: reducedMotion ? "0ms" : `${idx * 80}ms` }}
                className={cn(
                  "rounded-[20px] border border-border bg-surface px-4 py-6 text-center shadow-card transition-all duration-300 motion-reduce:transition-none sm:px-6 sm:py-7 dark:bg-surface-glass dark:shadow-glass",
                  "hover:-translate-y-1 hover:border-brand-red/50 motion-reduce:hover:translate-y-0",
                  isRevealed ? "translate-y-0 opacity-100" : "translate-y-4 opacity-0"
                )}
              >
                <div className="font-display text-[36px] leading-none text-brand-blue sm:text-[46px] dark:text-brand-yellow">
                  <AnimatedCounter
                    target={stat.target}
                    suffix={stat.suffix}
                    active={isRevealed}
                    reducedMotion={reducedMotion}
                  />
                </div>
                <p className="mt-2.5 font-heading text-sm font-bold text-text sm:text-base">
                  {copy.label}
                </p>
                <p className="mt-1 font-sans text-xs leading-snug text-muted sm:text-[13px]">
                  {copy.hint}
                </p>
              </div>
            );
          })}
        </div>
      </Container>
    </section>
  );
}
