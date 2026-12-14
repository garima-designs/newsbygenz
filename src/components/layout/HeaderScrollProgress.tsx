"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

/**
 * Single synchronized 2px reading progress bar rendered once inside the sticky Header.
 * When an article reading target (`[data-article-progress-target="true"]`) is mounted,
 * progress is measured specifically across the article reading region rather than duplicating bars.
 */
export function HeaderScrollProgress() {
  const pathname = usePathname();
  const barRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    let frameId: number | null = null;

    function updateProgress() {
      frameId = null;
      const bar = barRef.current;
      if (!bar) return;

      const articleEl = document.querySelector<HTMLElement>(
        '[data-article-progress-target="true"]'
      );
      if (articleEl) {
        const rect = articleEl.getBoundingClientRect();
        const startY = Math.max(0, rect.top + window.scrollY - 120);
        const endY = Math.max(
          startY + 1,
          startY + articleEl.offsetHeight - window.innerHeight * 0.65
        );
        const ratio = Math.min(1, Math.max(0, (window.scrollY - startY) / (endY - startY)));
        bar.style.transform = `scaleX(${ratio.toFixed(4)})`;
        return;
      }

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
  }, [pathname]);

  return (
    <span
      ref={barRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 -bottom-[2px] h-[2px] origin-left bg-brand-red will-change-transform motion-reduce:hidden"
      style={{ transform: "scaleX(0)" }}
    />
  );
}
