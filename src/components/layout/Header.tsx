"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { memo, useCallback, useRef, useState } from "react";
import { Logo } from "@/components/brand/Logo";
import { useSiteSettings } from "@/components/providers/SiteSettingsContext";
import { Container } from "@/components/ui/Container";
import { IconButton } from "@/components/ui/IconButton";
import { getPillClassName } from "@/components/ui/Pill";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { WeatherChip } from "@/features/weather/WeatherChip";
import { useScrolledHeader } from "@/hooks/useScrolledHeader";
import { useMessages } from "@/i18n/context";
import { triggerHomeReset } from "@/lib/navigation";
import { cn } from "@/lib/utils";
import { ExpandableSearch } from "./ExpandableSearch";
import { HeaderScrollProgress } from "./HeaderScrollProgress";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { LiveDate } from "./LiveDate";
import { MobileBottomNav } from "./MobileBottomNav";
import { MobileDrawer } from "./MobileDrawer";
import { MobileSearchSheet } from "./MobileSearchSheet";

const HeaderDesktopMeta = memo(function HeaderDesktopMeta({ hidden }: { hidden: boolean }) {
  return (
    <div
      className={cn(
        "flex items-center gap-2.5 transition-opacity duration-200 motion-reduce:transition-none",
        hidden && "md:pointer-events-none md:opacity-0 xl:pointer-events-auto xl:opacity-100"
      )}
    >
      <LiveDate className="min-w-[5.75rem]" />
      <span aria-hidden="true" className="h-4 w-px bg-border-strong" />
      <WeatherChip className="min-w-[144px]" />
    </div>
  );
});

const HeaderDesktopActions = memo(function HeaderDesktopActions({
  subscribeLabel,
  subscribeUrl,
  onExpandedChange,
}: {
  subscribeLabel: string;
  subscribeUrl: string;
  onExpandedChange: (expanded: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-end gap-1.5 xl:gap-2.5">
      <ExpandableSearch onExpandedChange={onExpandedChange} />
      <LanguageSwitcher />
      <ThemeToggle />
      <Link
        href={subscribeUrl || "/contact"}
        className={getPillClassName(
          "red",
          "md",
          "btn-press btn-shine h-10 px-3.5 text-xs font-bold whitespace-nowrap xl:px-5 xl:text-sm"
        )}
      >
        {subscribeLabel}
      </Link>
    </div>
  );
});

export function Header() {
  const pathname = usePathname();
  const messages = useMessages();
  const { settings } = useSiteSettings();
  const scrolled = useScrolledHeader();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [searchExpanded, setSearchExpanded] = useState(false);
  const [focusSearchOnOpen, setFocusSearchOnOpen] = useState(false);
  const mobileMenuButtonRef = useRef<HTMLButtonElement>(null);
  const desktopMenuButtonRef = useRef<HTMLButtonElement>(null);
  const activeMenuTriggerRef = useRef<HTMLButtonElement | null>(null);
  const mobileSearchTriggerRef = useRef<HTMLButtonElement | null>(null);

  const openDrawer = useCallback((focusSearch = false, triggerEl?: HTMLButtonElement | null) => {
    if (triggerEl) {
      activeMenuTriggerRef.current = triggerEl;
    }
    setFocusSearchOnOpen(focusSearch);
    setDrawerOpen(true);
  }, []);

  const closeDrawer = useCallback(() => setDrawerOpen(false), []);

  const openMobileSearch = useCallback((triggerEl: HTMLButtonElement) => {
    mobileSearchTriggerRef.current = triggerEl;
    setMobileSearchOpen(true);
  }, []);

  const closeMobileSearch = useCallback(() => setMobileSearchOpen(false), []);

  const handleOpenDrawerFromBottomNav = useCallback(
    (triggerEl?: HTMLButtonElement | null) => openDrawer(false, triggerEl),
    [openDrawer]
  );

  return (
    <>
      <header
        data-scrolled={scrolled ? "true" : "false"}
        className={cn(
          "vt-header intro-header-drop sticky top-0 z-[var(--z-header)] translate-z-0 border-b backdrop-blur-glass transition-[background-color,border-color,box-shadow] duration-300 ease-[var(--ease-out)] will-change-[background-color,box-shadow] motion-reduce:transition-none",
          scrolled
            ? "border-border bg-surface-glass-strong shadow-glass"
            : "border-border/40 bg-surface-glass shadow-none"
        )}
      >
        <Container>
          {/* Mobile Header (< 768px): Fixed constant row heights prevent scroll bounce */}
          <div className="md:hidden">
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
                className={cn(
                  "inline-flex min-h-11 max-w-[60vw] items-center justify-center justify-self-center rounded-[12px] transition-transform duration-300 ease-[var(--ease-out)] motion-reduce:transition-none",
                  scrolled && "scale-[0.94]"
                )}
              >
                <Logo
                  variant="horizontal"
                  width={118}
                  darkSurface="glow"
                  customSrc={settings.logoLightUrl}
                  customDarkSrc={settings.logoDarkUrl}
                  priority
                />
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

            <div className="flex h-[36px] items-center justify-between gap-3 border-t border-border text-sm">
              <LiveDate className="min-w-[5.25rem] text-sm" />
              <WeatherChip className="min-w-[120px] justify-end text-sm" />
            </div>
          </div>

          {/* Tablet & Desktop Header (>= 768px): Strictly constant 68px height (scale transform only on logo) */}
          <div className="hidden md:grid md:h-[68px] md:grid-cols-[1fr_auto_1fr] md:items-center md:gap-4">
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

              <HeaderDesktopMeta hidden={searchExpanded} />
            </div>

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
                className={cn(
                  "inline-flex min-h-10 items-center rounded-[12px] transition-transform duration-300 ease-[var(--ease-out)] motion-reduce:transition-none",
                  scrolled && "scale-[0.88]"
                )}
              >
                <span className="hidden xl:inline-flex">
                  <Logo
                    variant="horizontal"
                    width={172}
                    darkSurface="glow"
                    customSrc={settings.logoLightUrl}
                    customDarkSrc={settings.logoDarkUrl}
                    priority
                  />
                </span>
                <span className="inline-flex xl:hidden">
                  <Logo
                    variant="horizontal"
                    width={154}
                    darkSurface="glow"
                    customSrc={settings.logoLightUrl}
                    customDarkSrc={settings.logoDarkUrl}
                    priority
                  />
                </span>
              </Link>
            </div>

            <HeaderDesktopActions
              subscribeLabel={settings.subscribeText || messages.header.subscribe}
              subscribeUrl={settings.subscribeUrl || "/contact"}
              onExpandedChange={setSearchExpanded}
            />
          </div>
        </Container>

        <HeaderScrollProgress />
      </header>

      <MobileDrawer
        open={drawerOpen}
        onClose={closeDrawer}
        focusSearchOnOpen={focusSearchOnOpen}
        returnFocusRef={activeMenuTriggerRef}
      />

      <MobileSearchSheet
        open={mobileSearchOpen}
        onClose={closeMobileSearch}
        returnFocusRef={mobileSearchTriggerRef}
      />

      <MobileBottomNav
        drawerOpen={drawerOpen}
        searchOpen={mobileSearchOpen}
        onOpenDrawer={handleOpenDrawerFromBottomNav}
        onOpenSearch={openMobileSearch}
      />
    </>
  );
}
