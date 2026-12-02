"use client";

import { useEffect, useRef, useState } from "react";
import { Container } from "@/components/ui/Container";
import { WorkflowStepIcon, type WorkflowStepId } from "@/features/about/AboutDecorations";
import { useReveal } from "@/hooks/useReveal";
import { useMessages } from "@/i18n/context";
import { cn } from "@/lib/utils";

/**
 * 4-step editorial workflow ("How We Work") with scroll-driven line fill:
 * horizontal on desktop, vertical timeline on mobile.
 */
export function AboutWorkflowSection() {
  const { about } = useMessages();
  const { workflow } = about;
  const { ref: sectionRef, isRevealed, reducedMotion } = useReveal<HTMLElement>();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [lineProgress, setLineProgress] = useState(0);

  useEffect(() => {
    if (reducedMotion) return;

    let frame = 0;
    const updateProgress = () => {
      frame = 0;
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || 800;
      const raw = (vh * 0.78 - rect.top) / Math.max(1, rect.height + vh * 0.25);
      setLineProgress(Math.max(0.08, Math.min(1, raw)));
    };

    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(updateProgress);
    };

    const initFrame = requestAnimationFrame(updateProgress);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(initFrame);
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
    };
  }, [reducedMotion]);

  const effectiveProgress = reducedMotion ? 1 : lineProgress;

  return (
    <section
      ref={sectionRef}
      aria-labelledby="about-workflow-heading"
      className="bg-bg py-14 md:py-24"
    >
      <Container>
        <div className="mb-10 text-center md:mb-12">
          <h2
            id="about-workflow-heading"
            className="font-display text-[34px] leading-[1.05] text-text sm:text-[44px]"
          >
            {workflow.title}
          </h2>
          <span
            aria-hidden="true"
            className={cn(
              "mx-auto mt-3 block h-1 w-20 origin-center rounded-full bg-brand-red transition-transform duration-500 motion-reduce:transition-none",
              isRevealed ? "scale-x-100" : "scale-x-0"
            )}
          />
          <p className="mt-3 font-sans text-sm text-muted sm:text-base">{workflow.subtitle}</p>
        </div>

        <div ref={containerRef} className="relative">
          {/* Desktop horizontal connecting track */}
          <div
            aria-hidden="true"
            className="absolute top-6 right-[12%] left-[12%] hidden h-1 overflow-hidden rounded-full bg-border lg:block"
          >
            <div
              className="h-full origin-left rounded-full bg-brand-red transition-transform duration-150 motion-reduce:transition-none"
              style={{ transform: `scaleX(${effectiveProgress})` }}
            />
          </div>

          {/* Mobile vertical connecting track */}
          <div
            aria-hidden="true"
            className="absolute top-6 bottom-6 left-6 w-1 overflow-hidden rounded-full bg-border lg:hidden"
          >
            <div
              className="w-full origin-top rounded-full bg-brand-red transition-transform duration-150 motion-reduce:transition-none"
              style={{ height: "100%", transform: `scaleY(${effectiveProgress})` }}
            />
          </div>

          <ol className="grid gap-6 lg:grid-cols-4 lg:gap-5">
            {workflow.steps.map((step, idx) => {
              const stepId = step.id as WorkflowStepId;
              return (
                <li
                  key={step.id}
                  style={{ transitionDelay: reducedMotion ? "0ms" : `${idx * 80}ms` }}
                  className={cn(
                    "relative flex items-start gap-4 pl-0 transition-all duration-300 motion-reduce:transition-none lg:flex-col lg:items-center lg:text-center",
                    isRevealed ? "translate-y-0 opacity-100" : "translate-y-4 opacity-0"
                  )}
                >
                  <div className="relative z-10 flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 border-brand-red bg-surface text-brand-blue shadow-card dark:bg-surface-glass dark:text-brand-yellow">
                    <WorkflowStepIcon id={stepId} />
                  </div>

                  <div className="flex-1 rounded-[20px] border border-border bg-surface p-5 shadow-card dark:bg-surface-glass dark:shadow-glass">
                    <span className="font-meta text-[11px] font-bold tracking-wider text-brand-red">
                      0{idx + 1}
                    </span>
                    <h3 className="mt-1 font-display text-[22px] leading-[1.1] text-text">
                      {step.title}
                    </h3>
                    <p className="mt-2 font-sans text-sm leading-[1.55] text-muted">
                      {step.description}
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      </Container>
    </section>
  );
}
