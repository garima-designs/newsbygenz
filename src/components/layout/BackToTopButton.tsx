"use client";

import { useEffect, useState } from "react";
import { useMessages } from "@/i18n/context";
import { cn } from "@/lib/utils";

const SCROLL_THRESHOLD_PX = 600;

export function BackToTopButton() {
  const messages = useMessages();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    function handleScroll() {
      setVisible(window.scrollY > SCROLL_THRESHOLD_PX);
    }

    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  if (!visible) return null;

  function handleClick() {
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({
      top: 0,
      behavior: prefersReducedMotion ? "auto" : "smooth",
    });
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={messages.nav.backToTop}
      title={messages.nav.backToTop}
      className={cn(
        "fixed right-4 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-[var(--z-nav)] inline-flex h-11 w-11 items-center justify-center rounded-pill border border-border-strong bg-surface-glass-strong text-text shadow-glass backdrop-blur-glass transition-transform hover:-translate-y-0.5 hover:border-brand-blue motion-reduce:transition-none motion-reduce:hover:translate-y-0 md:right-6 md:bottom-6"
      )}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className="h-5 w-5"
      >
        <path d="m18 15-6-6-6 6" />
      </svg>
    </button>
  );
}
