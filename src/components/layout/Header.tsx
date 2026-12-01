"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Logo } from "@/components/brand/Logo";
import { Container } from "@/components/ui/Container";
import { IconButton } from "@/components/ui/IconButton";
import { getPillClassName } from "@/components/ui/Pill";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { WeatherChip } from "@/features/weather/WeatherChip";
import { useMessages } from "@/i18n/context";
import { triggerHomeReset } from "@/lib/navigation";
import { cn } from "@/lib/utils";
import { ExpandableSearch } from "./ExpandableSearch";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { LiveDate } from "./LiveDate";
import { MobileBottomNav } from "./MobileBottomNav";
import { MobileDrawer } from "./MobileDrawer";
import { MobileSearchSheet } from "./MobileSearchSheet";

export function Header() {
  const pathname = usePathname();
  const messages = useMessages();
  const [scrolled, setScrolled] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [searchExpanded, setSearchExpanded] = useState(false);
  const [focusSearchOnOpen, setFocusSearchOnOpen] = useState(false);
  const mobileMenuButtonRef = useRef<HTMLButtonElement>(null);
  const desktopMenuButtonRef = useRef<HTMLButtonElement>(null);
  const activeMenuTriggerRef = useRef<HTMLButtonElement | null>(null);
  const mobileSearchTriggerRef = useRef<HTMLButtonElement | null>(null);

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

  function openMobileSearch(triggerEl: HTMLButtonElement) {
    mobileSearchTriggerRef.current = triggerEl;
    setMobileSearchOpen(true);
  }

  return (
    <>
      <header
        className={cn(
          "sticky top-0 z-[var(--z-header)] border-b transition-colors duration-200 motion-reduce:transition-none",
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
                aria-label={messages.header.menuOpenAria}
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
                onClick={(event) => triggerHomeReset(pathname, event)}
                aria-label={messages.header.homeAria}
                className="inline-flex min-h-11 max-w-[60vw] items-center justify-center justify-self-center rounded-[12px]"
              >
                <Logo variant="horizontal" width={118} darkSurface="glow" priority />
              </Link>

              <div className="flex items-center gap-2">
                <IconButton
                  aria-label={messages.header.searchLabel}
                  aria-expanded={mobileSearchOpen}
                  shape="pill"
                  onClick={(event) => openMobileSearch(event.currentTarget)}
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
                aria-label={messages.header.menuOpenAria}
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

              <div
                className={cn(
                  "flex items-center gap-2.5 transition-opacity duration-200 motion-reduce:transition-none",
                  searchExpanded &&
                    "md:pointer-events-none md:opacity-0 xl:pointer-events-auto xl:opacity-100"
                )}
              >
                <LiveDate />
                <span aria-hidden="true" className="h-4 w-px bg-border-strong" />
                <WeatherChip />
              </div>
            </div>

            {/* Center Zone: Brand Logo (smoothly fades if expanded search uses center space) */}
            <div
              className={cn(
                "flex justify-center transition-opacity duration-200 motion-reduce:transition-none",
                searchExpanded && "pointer-events-none opacity-0"
              )}
            >
              <Link
                href="/"
                onClick={(event) => triggerHomeReset(pathname, event)}
                aria-label={messages.header.homeAria}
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
              <ExpandableSearch onExpandedChange={setSearchExpanded} />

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
                {messages.header.subscribe}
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

      <MobileSearchSheet
        open={mobileSearchOpen}
        onClose={() => setMobileSearchOpen(false)}
        returnFocusRef={mobileSearchTriggerRef}
      />

      <MobileBottomNav
        drawerOpen={drawerOpen}
        searchOpen={mobileSearchOpen}
        onOpenDrawer={(triggerEl) => openDrawer(false, triggerEl)}
        onOpenSearch={openMobileSearch}
      />
    </>
  );
}
