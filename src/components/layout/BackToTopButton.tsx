"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useMessages } from "@/i18n/context";
import { cn } from "@/lib/utils";

const SCROLL_THRESHOLD_PX = 600;

export function BackToTopButton() {
  const pathname = usePathname();
  const messages = useMessages();
  const [visible, setVisible] = useState(false);
  const isArticlePage = Boolean(pathname?.startsWith("/article/"));

  useEffect(() => {
    function handleScroll() {
      setVisible(window.scrollY > SCROLL_THRESHOLD_PX);
    }

    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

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
      aria-hidden={!visible}
      tabIndex={visible ? 0 : -1}
      className={cn(
        "btn-press fixed right-4 z-[var(--z-nav)] inline-flex h-11 w-11 items-center justify-center rounded-pill border border-border-strong bg-surface-glass-strong text-text shadow-glass backdrop-blur-glass transition-[transform,opacity] duration-300 ease-[var(--ease-spring)] hover:-translate-y-0.5 hover:border-brand-blue motion-reduce:transition-none motion-reduce:hover:translate-y-0 md:right-6 xl:bottom-6",
        isArticlePage
          ? "bottom-[calc(4.5rem+env(safe-area-inset-bottom))]"
          : "bottom-[max(1.25rem,env(safe-area-inset-bottom))] md:bottom-6",
        visible ? "scale-100 opacity-100" : "pointer-events-none scale-90 opacity-0"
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
