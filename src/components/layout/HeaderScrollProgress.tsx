"use client";

import { useEffect, useRef } from "react";

/**
 * Direct-DOM 2px reading progress bar animated purely via GPU `scaleX`
 * so scroll ticks never trigger React state re-renders inside Header.
 */
export function HeaderScrollProgress() {
  const barRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    let frameId: number | null = null;

    function updateProgress() {
      frameId = null;
      const bar = barRef.current;
      if (!bar) return;
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const ratio = Math.min(1, Math.max(0, window.scrollY / maxScroll));
      bar.style.transform = `scaleX(${ratio.toFixed(4)})`;
    }

    function schedule() {
      if (frameId === null) {
        frameId = window.requestAnimationFrame(updateProgress);
      }
    }

    updateProgress();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    return () => {
      if (frameId !== null) window.cancelAnimationFrame(frameId);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, []);

  return (
    <span
      ref={barRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 -bottom-[2px] h-[2px] origin-left bg-brand-red will-change-transform motion-reduce:hidden"
      style={{ transform: "scaleX(0)" }}
    />
  );
}
