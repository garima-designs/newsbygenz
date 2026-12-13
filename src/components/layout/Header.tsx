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
      <LiveDate className="min-w-[4.25rem] lg:min-w-[5.75rem]" />
      <span aria-hidden="true" className="h-4 w-px shrink-0 bg-border-strong" />
      <WeatherChip
        hideCityOnMd
        className="max-w-[72px] min-w-0 lg:max-w-[190px] lg:min-w-[144px]"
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
    <div className="flex items-center justify-end gap-[var(--space-2)] lg:gap-[var(--space-3)]">
      <ExpandableSearch onExpandedChange={onExpandedChange} />
      <LanguageSwitcher className="min-w-[92px] lg:min-w-[116px] xl:min-w-[126px]" />
      <ThemeToggle />
      <Link
        href={subscribeUrl || "/contact"}
        className={getPillClassName(
          "red",
          "md",
          "btn-press btn-shine h-11 rounded-[var(--radius-control)] px-[var(--space-3)] text-xs font-bold whitespace-nowrap lg:px-[var(--space-4)] xl:px-[var(--space-6)] xl:text-sm"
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
      className="group relative inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] p-px shadow-card transition-[transform,box-shadow] duration-[var(--dur-fast)] ease-[var(--ease-out)] [background:var(--gradient-accent)] hover:shadow-[0_0_18px_rgba(43,80,170,0.34)] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none active:scale-95 motion-reduce:transition-none motion-reduce:active:scale-100 dark:hover:shadow-[0_0_20px_rgba(91,130,229,0.42)]"
    >
      <span className="inline-flex h-full w-full items-center justify-center rounded-[13px] bg-surface-glass-strong text-text transition-colors duration-200 group-hover:bg-surface">
        <span
          aria-hidden="true"
          className="relative flex h-5 w-5 flex-col items-center justify-center"
        >
          <span
            className={cn(
              "absolute h-[2px] w-[18px] rounded-full bg-current transition-transform duration-[250ms] ease-out motion-reduce:transition-none",
              open ? "translate-y-0 rotate-45" : "-translate-y-[5.5px]"
            )}
          />
          <span
            className={cn(
              "absolute h-[2px] w-[18px] rounded-full bg-current transition-[opacity,transform] duration-[250ms] ease-out motion-reduce:transition-none",
              open ? "scale-x-0 opacity-0" : "scale-x-100 opacity-100"
            )}
          />
          <span
            className={cn(
              "absolute h-[2px] w-[18px] rounded-full bg-current transition-transform duration-[250ms] ease-out motion-reduce:transition-none",
              open ? "translate-y-0 -rotate-45" : "translate-y-[5.5px]"
            )}
          />
        </span>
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
      {/* Constant-height sticky slot prevents layout jump as inner header shrinks 76px -> 64px */}
      <div className="pointer-events-none sticky top-0 z-[var(--z-header)] h-[var(--header-mobile-row-height)] md:h-[var(--header-row-height)]">
        <header
          data-scrolled={scrolled ? "true" : "false"}
          className={cn(
            "vt-header pointer-events-auto relative h-[var(--header-mobile-row-height)] translate-z-0 border-b backdrop-blur-glass transition-[height,background-color,border-color,box-shadow] duration-[var(--dur-base)] ease-[var(--ease-out)] will-change-[height,background-color,box-shadow] motion-reduce:transition-none",
            scrolled
              ? "border-border bg-surface-glass-strong shadow-glass md:h-16"
              : "border-border/40 bg-surface-glass shadow-none md:h-[var(--header-row-height)]"
          )}
        >
          <Container className="h-full">
            {/* Phone Header (< 768px): Strictly 64px single row (Hamburger, Logo, Search, Theme) */}
            <div className="grid h-full grid-cols-[1fr_auto_1fr] items-center gap-[var(--space-2)] md:hidden">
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
                    "inline-flex min-h-11 max-w-[38vw] items-center justify-center rounded-[var(--radius-control)] transition-transform duration-[var(--dur-base)] ease-[var(--ease-out)] motion-reduce:transition-none",
                    scrolled && "scale-[0.94]"
                  )}
                >
                  <Logo
                    variant="horizontal"
                    width={120}
                    priority
                    darkSurface="glow"
                    customSrc={settings.logoLightUrl}
                    customDarkSrc={settings.logoDarkUrl}
                  />
                </Link>
              </div>

              <div className="flex items-center justify-end gap-[var(--space-2)]">
                <IconButton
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

            {/* Tablet & Desktop Header (>= 768px): 76px shrinking cleanly to 64px on scroll */}
            <div className="hidden h-full md:grid md:grid-cols-[1fr_auto_1fr] md:items-center md:gap-2 lg:gap-[var(--space-4)]">
              <div className="flex min-w-0 items-center gap-[var(--space-2)] lg:gap-[var(--space-3)]">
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
                    "inline-flex min-h-11 items-center rounded-[var(--radius-control)] transition-transform duration-[var(--dur-base)] ease-[var(--ease-out)] motion-reduce:transition-none",
                    scrolled && "scale-[0.88]"
                  )}
                >
                  <span className="hidden xl:inline-flex">
                    <Logo
                      variant="horizontal"
                      width={216}
                      priority
                      darkSurface="glow"
                      customSrc={settings.logoLightUrl}
                      customDarkSrc={settings.logoDarkUrl}
                    />
                  </span>
                  <span className="hidden lg:inline-flex xl:hidden">
                    <Logo
                      variant="horizontal"
                      width={194}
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
