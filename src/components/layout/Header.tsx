"use client";

import dynamic from "next/dynamic";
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
import { useLocale, useMessages } from "@/i18n/context";
import { triggerHomeReset } from "@/lib/navigation";
import { cn } from "@/lib/utils";
import { ExpandableSearch } from "./ExpandableSearch";
import { HeaderScrollProgress } from "./HeaderScrollProgress";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { LiveDate } from "./LiveDate";

const MobileDrawer = dynamic(() => import("./MobileDrawer").then((mod) => mod.MobileDrawer), {
  ssr: false,
});

const MobileSearchSheet = dynamic(
  () => import("./MobileSearchSheet").then((mod) => mod.MobileSearchSheet),
  { ssr: false }
);

const HeaderDesktopMeta = memo(function HeaderDesktopMeta({ hidden }: { hidden: boolean }) {
  return (
    <div
      className={cn(
        "flex min-w-0 items-center gap-2 transition-opacity duration-200 motion-reduce:transition-none lg:gap-2.5",
        hidden && "md:pointer-events-none md:opacity-0 xl:pointer-events-auto xl:opacity-100"
      )}
    >
      <LiveDate className="min-w-[4.5rem] lg:min-w-[5.75rem]" />
      <span aria-hidden="true" className="h-4 w-px shrink-0 bg-border-strong" />
      <WeatherChip
        hideCityOnMd
        className="max-w-[78px] min-w-0 lg:max-w-[196px] lg:min-w-[138px]"
      />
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
    <div className="flex items-center justify-end gap-1.5 lg:gap-2 xl:gap-2.5">
      <ExpandableSearch onExpandedChange={onExpandedChange} />
      <LanguageSwitcher />
      <ThemeToggle />
      <Link
        href={subscribeUrl || "/contact"}
        className={getPillClassName(
          "red",
          "md",
          "btn-press btn-shine h-11 rounded-pill px-3 text-xs font-bold whitespace-nowrap lg:px-4 xl:px-5 xl:text-sm"
        )}
      >
        {subscribeLabel}
      </Link>
    </div>
  );
});

const HamburgerButton = memo(function HamburgerButton({
  refObj,
  open,
  labelOpen,
  labelClose,
  onClick,
}: {
  refObj: React.RefObject<HTMLButtonElement | null>;
  open: boolean;
  labelOpen: string;
  labelClose: string;
  onClick: (event: React.MouseEvent<HTMLButtonElement>) => void;
}) {
  return (
    <button
      ref={refObj}
      type="button"
      aria-label={open ? labelClose : labelOpen}
      aria-expanded={open}
      aria-controls="mobile-nav-drawer"
      onClick={onClick}
      className={cn(
        "btn-press group inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] border border-border bg-[var(--site-control-glass)] text-text shadow-card backdrop-blur-md transition-[background-color,border-color,transform] duration-[var(--dur-fast)] ease-[var(--ease-out)] hover:border-border-strong hover:bg-[var(--site-control-glass-hover)] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none motion-reduce:transition-none",
        open && "border-brand-blue bg-brand-blue/10"
      )}
    >
      <span
        aria-hidden="true"
        className="relative flex h-5 w-5 flex-col items-center justify-center"
      >
        <span
          className={cn(
            "absolute h-[1.75px] w-[17px] rounded-full bg-current transition-transform duration-200 ease-[var(--ease-out)] motion-reduce:transition-none",
            open ? "translate-y-0 rotate-45" : "-translate-y-[5px]"
          )}
        />
        <span
          className={cn(
            "absolute h-[1.75px] w-[17px] rounded-full bg-current transition-[opacity,transform] duration-200 ease-[var(--ease-out)] motion-reduce:transition-none",
            open ? "scale-x-0 opacity-0" : "scale-x-100 opacity-100"
          )}
        />
        <span
          className={cn(
            "absolute h-[1.75px] w-[17px] rounded-full bg-current transition-transform duration-200 ease-[var(--ease-out)] motion-reduce:transition-none",
            open ? "translate-y-0 -rotate-45" : "translate-y-[5px]"
          )}
        />
      </span>
    </button>
  );
});

export function Header() {
  const pathname = usePathname();
  const { locale } = useLocale();
  const messages = useMessages();
  const { settings } = useSiteSettings();
  const scrolled = useScrolledHeader();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerMounted, setDrawerMounted] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [mobileSearchMounted, setMobileSearchMounted] = useState(false);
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
    setDrawerMounted(true);
    setDrawerOpen(true);
  }, []);

  const closeDrawer = useCallback(() => setDrawerOpen(false), []);

  const openMobileSearch = useCallback((triggerEl: HTMLButtonElement) => {
    mobileSearchTriggerRef.current = triggerEl;
    setMobileSearchMounted(true);
    setMobileSearchOpen(true);
  }, []);

  const closeMobileSearch = useCallback(() => setMobileSearchOpen(false), []);

  return (
    <>
      {/* Constant-height sticky slot prevents layout jump as inner header adapts on scroll */}
      <div className="pointer-events-none sticky top-0 z-[var(--z-header)] h-[var(--header-mobile-row-height)] md:h-[var(--header-row-height)]">
        <header
          data-scrolled={scrolled ? "true" : "false"}
          className={cn(
            "vt-header pointer-events-auto relative h-[var(--header-mobile-row-height)] translate-z-0 border-b backdrop-blur-md transition-[height,background-color,border-color,box-shadow] duration-200 ease-[var(--ease-out)] will-change-[height,background-color,box-shadow] motion-reduce:transition-none",
            scrolled
              ? "border-border bg-[var(--site-header-glass-scrolled)] shadow-card md:h-16"
              : "border-border/40 bg-[var(--site-header-glass)] shadow-none md:h-[var(--header-row-height)]"
          )}
        >
          <Container className="h-full">
            {/* Phone Header (< 768px): Compact 64px single row (Hamburger, Centred Logo, Search, Theme) */}
            <div className="grid h-full grid-cols-[1fr_auto_1fr] items-center gap-2 md:hidden">
              <div className="flex items-center">
                <HamburgerButton
                  refObj={mobileMenuButtonRef}
                  open={drawerOpen}
                  labelOpen={messages.header.menuOpenAria}
                  labelClose={messages.header.menuCloseAria}
                  onClick={(event) => openDrawer(false, event.currentTarget)}
                />
              </div>

              <div className="flex justify-center">
                <Link
                  href="/"
                  onClick={(event) => triggerHomeReset(pathname, event)}
                  aria-label={messages.header.homeAria}
                  className={cn(
                    "inline-flex min-h-11 max-w-[33vw] items-center justify-center rounded-[var(--radius-control)] transition-transform duration-200 ease-[var(--ease-out)] motion-reduce:transition-none",
                    scrolled && "scale-[0.94]"
                  )}
                >
                  <Logo
                    variant="horizontal"
                    width={106}
                    priority
                    darkSurface="glow"
                    customSrc={settings.logoLightUrl}
                    customDarkSrc={settings.logoDarkUrl}
                  />
                </Link>
              </div>

              <div className="flex items-center justify-end gap-1.5 sm:gap-2">
                <IconButton
                  shape="pill"
                  aria-label={messages.header.searchLabel}
                  aria-expanded={mobileSearchOpen}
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

            {/* Tablet & Desktop Header (>= 768px): balanced 3-column grid keeps Logo optically centred */}
            <div className="hidden h-full md:grid md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] md:items-center md:gap-2 lg:gap-4">
              <div className="flex min-w-0 items-center gap-2.5 lg:gap-3">
                <HamburgerButton
                  refObj={desktopMenuButtonRef}
                  open={drawerOpen}
                  labelOpen={messages.header.menuOpenAria}
                  labelClose={messages.header.menuCloseAria}
                  onClick={(event) => openDrawer(false, event.currentTarget)}
                />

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
                    "inline-flex min-h-11 items-center rounded-[var(--radius-control)] transition-transform duration-200 ease-[var(--ease-out)] motion-reduce:transition-none",
                    scrolled && "scale-[0.9]"
                  )}
                >
                  <span className="hidden xl:inline-flex">
                    <Logo
                      variant="horizontal"
                      width={202}
                      priority
                      darkSurface="glow"
                      customSrc={settings.logoLightUrl}
                      customDarkSrc={settings.logoDarkUrl}
                    />
                  </span>
                  <span className="hidden lg:inline-flex xl:hidden">
                    <Logo
                      variant="horizontal"
                      width={182}
                      priority
                      darkSurface="glow"
                      customSrc={settings.logoLightUrl}
                      customDarkSrc={settings.logoDarkUrl}
                    />
                  </span>
                  <span className="inline-flex lg:hidden">
                    <Logo
                      variant="horizontal"
                      width={136}
                      priority
                      darkSurface="glow"
                      customSrc={settings.logoLightUrl}
                      customDarkSrc={settings.logoDarkUrl}
                    />
                  </span>
                </Link>
              </div>

              <HeaderDesktopActions
                subscribeLabel={
                  locale === "en" && settings.subscribeText?.trim()
                    ? settings.subscribeText.trim()
                    : messages.header.subscribe
                }
                subscribeUrl={settings.subscribeUrl || "/contact"}
                onExpandedChange={setSearchExpanded}
              />
            </div>
          </Container>

          <HeaderScrollProgress />
        </header>
      </div>

      {drawerMounted && (
        <MobileDrawer
          open={drawerOpen}
          onClose={closeDrawer}
          focusSearchOnOpen={focusSearchOnOpen}
          returnFocusRef={activeMenuTriggerRef}
        />
      )}

      {mobileSearchMounted && (
        <MobileSearchSheet
          open={mobileSearchOpen}
          onClose={closeMobileSearch}
          returnFocusRef={mobileSearchTriggerRef}
        />
      )}
    </>
  );
}
