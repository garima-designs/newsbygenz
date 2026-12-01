"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Logo } from "@/components/brand/Logo";
import { Container } from "@/components/ui/Container";
import { IconButton } from "@/components/ui/IconButton";
import { getPillClassName } from "@/components/ui/Pill";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { WeatherChip } from "@/features/weather/WeatherChip";
import { cn } from "@/lib/utils";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { LiveDate } from "./LiveDate";
import { MobileDrawer } from "./MobileDrawer";

export function Header() {
  const [scrolled, setScrolled] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [focusSearchOnOpen, setFocusSearchOnOpen] = useState(false);
  const mobileMenuButtonRef = useRef<HTMLButtonElement>(null);
  const desktopMenuButtonRef = useRef<HTMLButtonElement>(null);
  const activeMenuTriggerRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    function handleScroll() {
      setScrolled(window.scrollY > 8);
    }

    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  function openDrawer(focusSearch = false, triggerEl?: HTMLButtonElement | null) {
    if (triggerEl) {
      activeMenuTriggerRef.current = triggerEl;
    }
    setFocusSearchOnOpen(focusSearch);
    setDrawerOpen(true);
  }

  return (
    <>
      <header
        className={cn(
          "sticky top-0 z-40 border-b transition-colors duration-200 motion-reduce:transition-none",
          scrolled
            ? "border-border bg-surface-glass shadow-glass backdrop-blur-glass"
            : "border-transparent bg-transparent"
        )}
      >
        <Container className="md:py-3">
          {/* Mobile Header (< 768px): Strict single active layout */}
          <div className="md:hidden">
            {/* Row 1 (60px): Menu (44x44) | Centered Logo (34px tall) | Search + Theme (44x44 each) */}
            <div className="grid h-[60px] grid-cols-[44px_1fr_auto] items-center gap-2">
              <IconButton
                ref={mobileMenuButtonRef}
                aria-label="Open navigation menu"
                aria-expanded={drawerOpen}
                aria-controls="mobile-nav-drawer"
                onClick={(event) => openDrawer(false, event.currentTarget)}
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                  className="h-5 w-5"
                >
                  <path d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              </IconButton>

              <Link
                href="/"
                aria-label="Khabar By GenZ home"
                className="inline-flex min-h-11 max-w-[60vw] items-center justify-center justify-self-center rounded-[12px]"
              >
                <Logo variant="horizontal" width={118} darkSurface="glow" priority />
              </Link>

              <div className="flex items-center gap-2">
                <IconButton
                  aria-label="Search news and topics"
                  shape="pill"
                  onClick={(event) => openDrawer(true, event.currentTarget)}
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                    className="h-4 w-4"
                  >
                    <circle cx="11" cy="11" r="8" />
                    <path d="m21 21-4.3-4.3" />
                  </svg>
                </IconButton>
                <ThemeToggle />
              </div>
            </div>

            {/* Row 2 (slim): Live date left, Weather chip right */}
            <div className="flex items-center justify-between gap-3 border-t border-border py-1.5 text-sm">
              <LiveDate className="text-sm" />
              <WeatherChip className="min-w-0 justify-end text-sm" />
            </div>
          </div>

          {/* Tablet & Desktop Header (>= 768px): 3-Zone Grid */}
          <div className="hidden md:grid md:grid-cols-[1fr_auto_1fr] md:items-center md:gap-4">
            {/* Left Zone */}
            <div className="flex min-w-0 items-center gap-3">
              <IconButton
                ref={desktopMenuButtonRef}
                aria-label="Open navigation menu"
                aria-expanded={drawerOpen}
                aria-controls="mobile-nav-drawer"
                onClick={(event) => openDrawer(false, event.currentTarget)}
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                  className="h-5 w-5"
                >
                  <path d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              </IconButton>

              <div className="flex items-center gap-2.5">
                <LiveDate />
                <span aria-hidden="true" className="h-4 w-px bg-border-strong" />
                <WeatherChip />
              </div>
            </div>

            {/* Center Zone: Brand Logo */}
            <div className="flex justify-center">
              <Link
                href="/"
                aria-label="Khabar By GenZ home"
                className="inline-flex min-h-10 items-center rounded-[12px]"
              >
                <span className="hidden xl:inline-flex">
                  <Logo variant="horizontal" width={172} darkSurface="glow" priority />
                </span>
                <span className="inline-flex xl:hidden">
                  <Logo variant="horizontal" width={154} darkSurface="glow" priority />
                </span>
              </Link>
            </div>

            {/* Right Zone */}
            <div className="flex items-center justify-end gap-1.5 xl:gap-2.5">
              {/* Desktop >= 1280px: full search pill */}
              <form
                role="search"
                onSubmit={(event) => event.preventDefault()}
                className="relative hidden items-center xl:flex"
              >
                <label htmlFor="header-search" className="sr-only">
                  Search news, topics
                </label>
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3.5 h-4 w-4 text-muted"
                >
                  <circle cx="11" cy="11" r="8" />
                  <path d="m21 21-4.3-4.3" />
                </svg>
                <input
                  id="header-search"
                  type="search"
                  placeholder="Search news, topics..."
                  className="h-10 w-[200px] rounded-pill border border-border bg-surface-glass pr-4 pl-10 text-sm text-text shadow-card backdrop-blur-glass transition-colors placeholder:text-muted focus:border-border-strong focus:bg-surface-glass-strong motion-reduce:transition-none"
                />
              </form>

              {/* Tablet 768-1279px: collapsed search icon button */}
              <IconButton
                aria-label="Search news and topics"
                shape="pill"
                className="inline-flex xl:hidden"
                onClick={(event) => openDrawer(true, event.currentTarget)}
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                  className="h-4 w-4"
                >
                  <circle cx="11" cy="11" r="8" />
                  <path d="m21 21-4.3-4.3" />
                </svg>
              </IconButton>

              <LanguageSwitcher />
              <ThemeToggle />

              <button
                type="button"
                className={getPillClassName(
                  "red",
                  "md",
                  "h-10 px-3.5 text-xs font-bold whitespace-nowrap xl:px-5 xl:text-sm"
                )}
              >
                Subscribe now
              </button>
            </div>
          </div>
        </Container>
      </header>

      <MobileDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        focusSearchOnOpen={focusSearchOnOpen}
        returnFocusRef={activeMenuTriggerRef}
      />
    </>
  );
}
