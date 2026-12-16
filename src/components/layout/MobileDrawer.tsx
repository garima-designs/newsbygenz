"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bookmark,
  Briefcase,
  ChevronRight,
  Clapperboard,
  Globe,
  Info,
  Landmark,
  Lightbulb,
  Mail,
  Mic,
  Newspaper,
  PlayCircle,
  ScrollText,
  Tv,
  Users,
  UsersRound,
  X,
} from "lucide-react";
import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type FormEvent,
  type RefObject,
  type TouchEvent,
} from "react";
import { Logo } from "@/components/brand/Logo";
import { useSiteSettings } from "@/components/providers/SiteSettingsContext";
import { HomeIcon } from "@/components/ui/HomeIcon";
import { IconButton } from "@/components/ui/IconButton";
import { getPillClassName } from "@/components/ui/Pill";
import { SafeImage } from "@/components/ui/SafeImage";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { renderHighlightedText } from "@/features/search/highlightText";
import { useLiveSearchSuggestions } from "@/features/search/useLiveSearchSuggestions";
import { useLocale, useMessages } from "@/i18n/context";
import { localized } from "@/i18n/localized";
import { formatMessage } from "@/i18n/messages";
import { CATEGORIES, resolveCategoryDisplayName } from "@/lib/categories.config";
import { formatReadTime } from "@/lib/formatters";
import { getPrimaryNavItems, isNavItemActive, triggerHomeReset } from "@/lib/navigation";
import { getSavedArticleIdsSnapshot, subscribeSavedArticleIds } from "@/lib/savedArticles";
import { cn } from "@/lib/utils";
import type { CategorySlug } from "@/types";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { LiveDate } from "./LiveDate";

interface MobileDrawerProps {
  open: boolean;
  onClose: () => void;
  focusSearchOnOpen?: boolean;
  returnFocusRef: RefObject<HTMLButtonElement | null>;
}

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

const DRAWER_TRANSITION_MS = 300;

function CategoryOutlineIcon({ slug, active }: { slug: string; active: boolean }) {
  const cls = cn("h-4 w-4 shrink-0", active ? "text-on-brand" : "text-muted");
  switch (slug) {
    case "politiq":
      return <Landmark aria-hidden="true" className={cls} />;
    case "social-samaaj":
      return <Users aria-hidden="true" className={cls} />;
    case "private-patrachaar":
      return <Mail aria-hidden="true" className={cls} />;
    case "desi-archive":
      return <ScrollText aria-hidden="true" className={cls} />;
    case "entertainment-zila":
      return <Clapperboard aria-hidden="true" className={cls} />;
    case "genz-awaaz":
      return <Mic aria-hidden="true" className={cls} />;
    case "geo-tea":
      return <Globe aria-hidden="true" className={cls} />;
    default:
      return <Newspaper aria-hidden="true" className={cls} />;
  }
}

function DrawerSocialIcon({
  network,
}: {
  network: "youtube" | "instagram" | "facebook" | "x" | "linkedin";
}) {
  switch (network) {
    case "youtube":
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="h-4 w-4">
          <path d="M21.58 7.19a2.75 2.75 0 0 0-1.94-1.95C17.93 4.78 12 4.78 12 4.78s-5.93 0-7.64.46A2.75 2.75 0 0 0 2.42 7.2 28.6 28.6 0 0 0 2 12a28.6 28.6 0 0 0 .42 4.81 2.75 2.75 0 0 0 1.94 1.95c1.71.46 7.64.46 7.64.46s5.93 0 7.64-.46a2.75 2.75 0 0 0 1.94-1.95A28.6 28.6 0 0 0 22 12a28.6 28.6 0 0 0-.42-4.81ZM10 15.1V8.9l5.2 3.1L10 15.1Z" />
        </svg>
      );
    case "instagram":
      return (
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
          <rect width="20" height="20" x="2" y="2" rx="5" />
          <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
          <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
        </svg>
      );
    case "facebook":
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="h-4 w-4">
          <path d="M14 13.5h2.5l1-4H14v-2c0-1.03 0-2 2-2h1.5V2.14c-.326-.043-1.557-.14-2.857-.14C11.928 2 10 3.657 10 6.7v2.8H7v4h3V22h4v-8.5Z" />
        </svg>
      );
    case "x":
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="h-3.5 w-3.5">
          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
        </svg>
      );
    case "linkedin":
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="h-4 w-4">
          <path d="M6.94 5a2 2 0 1 1-4-.002 2 2 0 0 1 4 .002ZM7 8.48H3V21h4V8.48Zm6.32 0H9.34V21h3.94v-6.57c0-3.66 4.77-4 4.77 0V21H22v-7.93c0-6.17-7.06-5.94-8.68-2.91V8.48Z" />
        </svg>
      );
  }
}

export function MobileDrawer({
  open,
  onClose,
  focusSearchOnOpen = false,
  returnFocusRef,
}: MobileDrawerProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { locale } = useLocale();
  const messages = useMessages();
  const { settings, navCategories, activeArticleCategory } = useSiteSettings();
  const orderedCategories = (
    navCategories && navCategories.length > 0 ? navCategories : CATEGORIES
  ).filter((c) => c.showInNav !== false);

  const [searchValue, setSearchValue] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [drawerActiveIdx, setDrawerActiveIdx] = useState(-1);
  const [prevOpen, setPrevOpen] = useState(open);
  const [mounted, setMounted] = useState(open);

  const savedSlugs = useSyncExternalStore(
    subscribeSavedArticleIds,
    getSavedArticleIdsSnapshot,
    () => [] as readonly string[]
  );

  const {
    articles: searchSuggestions,
    matchingCategories: drawerCategories,
    recentSearches: drawerRecentSearches,
    saveSearch: saveDrawerSearch,
    clearRecent: clearDrawerRecent,
  } = useLiveSearchSuggestions(searchValue, open, 250);

  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) {
      setMounted(true);
    }
  }

  const closing = !open && mounted;
  const rendered = open || mounted;

  const drawerRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const wasOpenRef = useRef(false);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  // Cleanly unmount after exit transition finishes
  useEffect(() => {
    if (open || !mounted) return;
    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = window.setTimeout(
      () => setMounted(false),
      prefersReducedMotion ? 0 : DRAWER_TRANSITION_MS
    );
    return () => window.clearTimeout(timer);
  }, [open, mounted]);

  // Body scroll lock + focus initialization/restoration
  useEffect(() => {
    if (open) {
      wasOpenRef.current = true;
      const previousOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";

      const target = focusSearchOnOpen ? searchInputRef.current : closeButtonRef.current;
      requestAnimationFrame(() => target?.focus());

      return () => {
        document.body.style.overflow = previousOverflow;
      };
    }

    if (wasOpenRef.current) {
      wasOpenRef.current = false;
      returnFocusRef.current?.focus();
    }
  }, [open, focusSearchOnOpen, returnFocusRef]);

  // ESC to close + accessible Tab focus trap inside drawer
  useEffect(() => {
    if (!rendered || closing) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }

      if (event.key !== "Tab" || !drawerRef.current) return;

      const focusables = Array.from(
        drawerRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
      ).filter((el) => el.offsetParent !== null);

      if (focusables.length === 0) return;

      const first = focusables[0];
      const last = focusables[focusables.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [rendered, closing, onClose]);

  function handleTouchStart(event: TouchEvent<HTMLDivElement>) {
    const touch = event.touches[0];
    if (!touch) return;
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  }

  function handleTouchEnd(event: TouchEvent<HTMLDivElement>) {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start) return;
    const touch = event.changedTouches[0];
    if (!touch) return;
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (dx < -56 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      onClose();
    }
  }

  if (!rendered) return null;

  const isHindi = locale === "hi";
  const configuredSocials = (
    [
      ["youtube", settings.socialLinks?.youtube, "YouTube"],
      ["instagram", settings.socialLinks?.instagram, "Instagram"],
      ["facebook", settings.socialLinks?.facebook, "Facebook"],
      ["x", settings.socialLinks?.x, "X"],
      ["linkedin", settings.socialLinks?.linkedin, "LinkedIn"],
    ] as const
  ).filter(([, href]) => typeof href === "string" && /^https?:\/\//i.test(href.trim()));

  const navItems = getPrimaryNavItems(
    messages.nav.home,
    Object.fromEntries(
      orderedCategories.map((category) => [
        category.slug,
        resolveCategoryDisplayName(category.slug, locale, orderedCategories, messages.categories),
      ])
    ) as Partial<Record<CategorySlug, string>>,
    orderedCategories
  );

  return (
    <div
      id="mobile-nav-drawer"
      className="fixed inset-0 z-[var(--z-drawer)] flex h-[100dvh]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="drawer-heading"
    >
      <h2 id="drawer-heading" className="sr-only">
        {messages.header.drawerAria}
      </h2>

      {/* Dimmed Backdrop */}
      <div
        aria-hidden="true"
        onClick={onClose}
        className={cn(
          "fixed inset-0 bg-black/55 backdrop-blur-sm",
          closing ? "motion-drawer-backdrop-out" : "motion-drawer-backdrop"
        )}
      />

      {/* Slide-in Editorial Drawer Panel */}
      <div
        ref={drawerRef}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className={cn(
          "relative z-10 flex h-full w-[min(92vw,400px)] flex-col border-r border-border bg-[var(--site-drawer-bg)] shadow-glass backdrop-blur-xl before:pointer-events-none before:absolute before:inset-y-0 before:-left-6 before:w-6 before:bg-[var(--site-drawer-bg)] before:content-['']",
          closing ? "motion-drawer-panel-out" : "motion-drawer-panel"
        )}
      >
        {/* A. Drawer Header */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-border pt-[max(0.75rem,env(safe-area-inset-top))] pr-4 pb-3 pl-[max(1rem,env(safe-area-inset-left))]">
          <Link
            href="/"
            onClick={(event) => {
              triggerHomeReset(pathname, event);
              onClose();
            }}
            aria-label={messages.header.homeAria}
            className="inline-flex min-h-10 items-center rounded-[var(--radius-control)] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <Logo
              variant="horizontal"
              width={92}
              darkSurface="none"
              customSrc={settings.logoLightUrl}
              customDarkSrc={settings.logoDarkUrl}
            />
          </Link>
          <IconButton
            ref={closeButtonRef}
            shape="pill"
            aria-label={messages.header.menuCloseAria}
            onClick={onClose}
            className="h-10 w-10"
          >
            <X aria-hidden="true" className="h-5 w-5" />
          </IconButton>
        </div>

        {/* Single Clean Unified Scrollable Body Area (prevents clipping on short viewports) */}
        <div className="thin-scrollbar flex min-h-0 flex-1 flex-col gap-3.5 overflow-y-auto overscroll-contain pt-3 pr-4 pb-0 pl-[max(1rem,env(safe-area-inset-left))]">
          {/* B. Full-width Rounded Pill Search */}
          <div className="space-y-2">
            <form
              role="search"
              onSubmit={(event: FormEvent) => {
                event.preventDefault();
                const trimmed = searchValue.trim();
                const totalItems = trimmed
                  ? drawerCategories.length + searchSuggestions.length
                  : drawerRecentSearches.length;
                if (drawerActiveIdx >= 0 && drawerActiveIdx < totalItems) {
                  if (!trimmed) {
                    const term = drawerRecentSearches[drawerActiveIdx];
                    saveDrawerSearch(term);
                    onClose();
                    router.push(`/search?q=${encodeURIComponent(term)}`);
                    return;
                  }
                  if (drawerActiveIdx < drawerCategories.length) {
                    const cat = drawerCategories[drawerActiveIdx];
                    onClose();
                    router.push(`/${cat.slug}`);
                    return;
                  }
                  const art = searchSuggestions[drawerActiveIdx - drawerCategories.length];
                  if (art) {
                    saveDrawerSearch(trimmed);
                    onClose();
                    router.push(`/article/${art.slug}`);
                    return;
                  }
                }
                if (!trimmed) return;
                saveDrawerSearch(trimmed);
                onClose();
                router.push(`/search?q=${encodeURIComponent(trimmed)}`);
              }}
              className="relative flex items-center"
            >
              <label htmlFor="drawer-search" className="sr-only">
                {messages.header.searchLabel}
              </label>
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                className="pointer-events-none absolute left-4 h-4 w-4 text-muted"
              >
                <circle cx="11" cy="11" r="8" />
                <path d="m21 21-4.3-4.3" />
              </svg>
              <input
                ref={searchInputRef}
                id="drawer-search"
                type="text"
                value={searchValue}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => window.setTimeout(() => setSearchFocused(false), 180)}
                onChange={(event) => {
                  setSearchValue(event.target.value);
                  setDrawerActiveIdx(-1);
                }}
                onKeyDown={(event) => {
                  const trimmed = searchValue.trim();
                  const total = trimmed
                    ? drawerCategories.length + searchSuggestions.length
                    : drawerRecentSearches.length;
                  if (total === 0) return;
                  if (event.key === "ArrowDown") {
                    event.preventDefault();
                    setDrawerActiveIdx((prev) => (prev + 1) % total);
                  } else if (event.key === "ArrowUp") {
                    event.preventDefault();
                    setDrawerActiveIdx((prev) => (prev - 1 + total) % total);
                  }
                }}
                placeholder={messages.header.searchPlaceholder}
                className="h-11 w-full rounded-pill border border-border bg-[var(--site-control-glass)] pr-9 pl-10 text-sm text-text placeholder:text-muted focus:border-border-strong focus:bg-[var(--site-control-glass-hover)] focus:outline-none"
              />
              {searchValue.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchValue("");
                    setDrawerActiveIdx(-1);
                    searchInputRef.current?.focus();
                  }}
                  aria-label={messages.header.searchClearAria}
                  className="btn-press absolute right-2 inline-flex h-7 w-7 items-center justify-center rounded-full text-muted transition-colors hover:bg-surface-muted hover:text-text"
                >
                  <X aria-hidden="true" className="h-4 w-4" />
                </button>
              )}
            </form>

            {(searchValue.trim().length > 0 ||
              (searchFocused && drawerRecentSearches.length > 0)) && (
              <div className="rounded-[var(--radius-card-sm)] border border-border bg-surface p-2 shadow-card">
                {searchValue.trim().length === 0 ? (
                  <div>
                    <div className="flex items-center justify-between px-1.5 pb-1">
                      <span className="text-[10px] font-bold tracking-wider text-muted uppercase">
                        {messages.search.recentSearches}
                      </span>
                      <button
                        type="button"
                        onClick={clearDrawerRecent}
                        className="text-[10px] font-semibold text-muted hover:text-brand-red"
                      >
                        {isHindi ? "साफ करें" : "Clear"}
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {drawerRecentSearches.map((term, idx) => (
                        <button
                          key={term}
                          type="button"
                          onClick={() => {
                            saveDrawerSearch(term);
                            onClose();
                            router.push(`/search?q=${encodeURIComponent(term)}`);
                          }}
                          className={cn(
                            "rounded-pill border px-2.5 py-1 text-xs font-medium",
                            drawerActiveIdx === idx
                              ? "border-brand-blue bg-brand-blue text-on-brand"
                              : "border-border bg-bg text-text hover:border-brand-blue"
                          )}
                        >
                          {term}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : drawerCategories.length === 0 && searchSuggestions.length === 0 ? (
                  <p className="px-2 py-1.5 text-xs text-muted">{messages.search.noResultsTitle}</p>
                ) : (
                  <div className="space-y-1.5">
                    {drawerCategories.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 border-b border-border pb-1.5">
                        {drawerCategories.map((cat, idx) => (
                          <Link
                            key={cat.slug}
                            href={`/${cat.slug}`}
                            onClick={onClose}
                            className={cn(
                              "rounded-pill border px-2.5 py-0.5 text-[11px] font-semibold",
                              drawerActiveIdx === idx
                                ? "border-brand-blue bg-brand-blue text-on-brand"
                                : "border-border bg-bg text-text hover:border-brand-blue"
                            )}
                          >
                            {cat.label}
                          </Link>
                        ))}
                      </div>
                    )}
                    {searchSuggestions.map((art, idx) => {
                      const active = drawerActiveIdx === drawerCategories.length + idx;
                      const loc = localized(art, locale);
                      const catLabel = resolveCategoryDisplayName(
                        art.category,
                        locale,
                        orderedCategories,
                        messages.categories
                      );
                      return (
                        <Link
                          key={art.id}
                          href={`/article/${art.slug}`}
                          onClick={() => {
                            saveDrawerSearch(searchValue.trim());
                            onClose();
                          }}
                          className={cn(
                            "flex items-center gap-2.5 rounded-thumb p-1.5 transition-colors",
                            active ? "bg-brand-blue text-on-brand" : "hover:bg-surface-muted"
                          )}
                        >
                          <div className="relative h-10 w-12 shrink-0 overflow-hidden rounded-[6px] bg-bg-elevated">
                            <SafeImage
                              src={art.thumbnail.src}
                              alt={art.thumbnail.alt}
                              fill
                              sizes="48px"
                              className="object-cover"
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <span className="line-clamp-1 block font-heading text-xs font-semibold">
                              {renderHighlightedText(loc.title, searchValue)}
                            </span>
                            <span
                              className={cn(
                                "block text-[10px]",
                                active ? "text-on-brand/80" : "text-muted"
                              )}
                            >
                              {catLabel} · {formatReadTime(art.readTimeMinutes, locale)}
                            </span>
                          </div>
                        </Link>
                      );
                    })}
                    {searchSuggestions.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          const trimmed = searchValue.trim();
                          if (!trimmed) return;
                          saveDrawerSearch(trimmed);
                          onClose();
                          router.push(`/search?q=${encodeURIComponent(trimmed)}`);
                        }}
                        className="mt-1 flex w-full items-center justify-between rounded-thumb border-t border-border px-2 py-1.5 text-xs font-bold text-brand-red hover:bg-surface-muted"
                      >
                        <span>
                          {formatMessage(messages.search.viewAllResults, {
                            query: searchValue.trim(),
                          })}
                        </span>
                        <span aria-hidden="true">→</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* C. Explore Navigation: Home + Categories with Outline Icons (No Numbers/Dots) */}
          <nav aria-label={messages.header.drawerNavAria} className="space-y-0.5">
            <div className="flex items-center justify-between px-2 pb-1">
              <p className="text-[11px] font-bold tracking-[0.08em] text-muted uppercase">
                {messages.header.sectionsHeading}
              </p>
              <LiveDate className="text-[11px] font-medium text-muted" />
            </div>

            {navItems.map((item, idx) => {
              const isActive = isNavItemActive(pathname, item.href, activeArticleCategory);

              return (
                <Link
                  key={item.id}
                  href={item.href}
                  lang={isHindi ? "hi" : "en"}
                  onClick={(event) => {
                    if (item.isHome) {
                      triggerHomeReset(pathname, event);
                    }
                    onClose();
                  }}
                  aria-current={isActive ? "page" : undefined}
                  style={{ "--drawer-idx": idx } as CSSProperties}
                  className={cn(
                    "group flex h-10 items-center justify-between gap-3 rounded-[12px] px-3 font-heading text-sm font-semibold transition-[background-color,color,transform] duration-200 ease-[var(--ease-out)] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100",
                    isHindi && "leading-[1.45] tracking-normal",
                    isActive
                      ? "bg-brand-blue font-bold text-on-brand shadow-sm"
                      : "text-text hover:bg-[var(--site-control-glass)]"
                  )}
                >
                  <span className="flex min-w-0 items-center gap-3">
                    {item.isHome ? (
                      <HomeIcon
                        className={cn(
                          "h-4 w-4 shrink-0",
                          isActive ? "text-on-brand" : "text-muted"
                        )}
                      />
                    ) : (
                      <CategoryOutlineIcon slug={String(item.id)} active={isActive} />
                    )}
                    <span className="min-w-0 truncate leading-snug">{item.label}</span>
                  </span>
                  <ChevronRight
                    aria-hidden="true"
                    className={cn(
                      "h-4 w-4 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0",
                      isActive ? "text-on-brand/85" : "text-muted/60"
                    )}
                  />
                </Link>
              );
            })}
          </nav>

          {/* D. Discover: Shows, Originals & Saved Articles */}
          <nav
            aria-label={messages.header.drawerDiscoverAria}
            className="space-y-1.5 border-t border-border pt-3"
          >
            <p className="px-2 text-[11px] font-bold tracking-[0.08em] text-muted uppercase">
              {messages.header.discoverHeading}
            </p>
            <div className="grid grid-cols-2 gap-2">
              <Link
                href="/shows"
                onClick={onClose}
                aria-current={pathname.startsWith("/shows") ? "page" : undefined}
                className={cn(
                  "flex min-h-10 items-center gap-2 rounded-[14px] border px-3 py-2 text-xs font-semibold transition-colors duration-150",
                  pathname.startsWith("/shows")
                    ? "border-brand-blue bg-brand-blue text-on-brand"
                    : "border-border bg-[var(--site-control-glass)] text-text hover:border-border-strong hover:bg-[var(--site-control-glass-hover)]"
                )}
              >
                <Tv
                  aria-hidden="true"
                  className={cn(
                    "h-4 w-4 shrink-0",
                    pathname.startsWith("/shows") ? "text-on-brand" : "text-brand-blue"
                  )}
                />
                <span className="min-w-0 truncate leading-snug">{messages.nav.shows}</span>
              </Link>
              <Link
                href="/originals"
                onClick={onClose}
                aria-current={pathname.startsWith("/originals") ? "page" : undefined}
                className={cn(
                  "flex min-h-10 items-center gap-2 rounded-[14px] border px-3 py-2 text-xs font-semibold transition-colors duration-150",
                  pathname.startsWith("/originals")
                    ? "border-brand-red bg-brand-red text-on-brand"
                    : "border-border bg-[var(--site-control-glass)] text-text hover:border-border-strong hover:bg-[var(--site-control-glass-hover)]"
                )}
              >
                <PlayCircle
                  aria-hidden="true"
                  className={cn(
                    "h-4 w-4 shrink-0",
                    pathname.startsWith("/originals") ? "text-on-brand" : "text-brand-red"
                  )}
                />
                <span className="min-w-0 truncate leading-snug">{messages.nav.originals}</span>
              </Link>
            </div>

            <Link
              href="/saved"
              onClick={onClose}
              aria-current={pathname === "/saved" ? "page" : undefined}
              className={cn(
                "group flex h-10 w-full items-center justify-between gap-3 rounded-[14px] border px-3.5 text-xs font-semibold transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                pathname === "/saved"
                  ? "border-brand-blue bg-brand-blue text-on-brand"
                  : "border-border bg-[var(--site-control-glass)] text-text hover:border-border-strong hover:bg-[var(--site-control-glass-hover)]"
              )}
            >
              <span className="flex items-center gap-2.5">
                <Bookmark
                  aria-hidden="true"
                  className={cn(
                    "h-4 w-4 shrink-0",
                    pathname === "/saved" ? "text-on-brand" : "text-brand-blue"
                  )}
                />
                <span>{messages.header.savedArticles}</span>
              </span>
              <span className="flex items-center gap-2">
                <span
                  className={cn(
                    "inline-flex min-w-6 items-center justify-center rounded-pill px-2 py-0.5 text-[11px] font-bold tabular-nums",
                    pathname === "/saved"
                      ? "bg-on-brand/20 text-on-brand"
                      : "bg-brand-blue/15 text-brand-blue dark:bg-brand-blue/30 dark:text-on-brand"
                  )}
                >
                  {savedSlugs.length}
                </span>
                <ChevronRight
                  aria-hidden="true"
                  className={cn(
                    "h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5",
                    pathname === "/saved" ? "text-on-brand/85" : "text-muted"
                  )}
                />
              </span>
            </Link>
          </nav>

          {/* E. Khabar By GenZ + F. Legal */}
          <nav
            aria-label={messages.header.drawerSecondaryAria}
            className="space-y-2 border-t border-border pt-3"
          >
            <p className="px-2 text-[11px] font-bold tracking-[0.08em] text-muted uppercase">
              {messages.header.brandHeading}
            </p>
            <div className="grid grid-cols-2 gap-2">
              <Link
                href="/about"
                onClick={onClose}
                className="flex min-h-9 items-center gap-2 rounded-[12px] border border-border bg-[var(--site-control-glass)] px-3 py-1.5 text-xs font-semibold text-text transition-colors duration-150 hover:border-border-strong hover:bg-[var(--site-control-glass-hover)]"
              >
                <Info aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-brand-blue" />
                <span className="min-w-0 truncate leading-snug">{messages.nav.aboutUs}</span>
              </Link>
              <Link
                href="/our-team"
                onClick={onClose}
                className="flex min-h-9 items-center gap-2 rounded-[12px] border border-border bg-[var(--site-control-glass)] px-3 py-1.5 text-xs font-semibold text-text transition-colors duration-150 hover:border-border-strong hover:bg-[var(--site-control-glass-hover)]"
              >
                <UsersRound aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-brand-blue" />
                <span className="min-w-0 truncate leading-snug">{messages.footer.staff}</span>
              </Link>
              <Link
                href="/careers"
                onClick={onClose}
                className="flex min-h-9 items-center gap-2 rounded-[12px] border border-border bg-[var(--site-control-glass)] px-3 py-1.5 text-xs font-semibold text-text transition-colors duration-150 hover:border-border-strong hover:bg-[var(--site-control-glass-hover)]"
              >
                <Briefcase aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-brand-blue" />
                <span className="min-w-0 truncate leading-snug">{messages.footer.career}</span>
              </Link>
              <Link
                href="/tips"
                onClick={onClose}
                className="flex min-h-9 items-center gap-2 rounded-[12px] border border-border bg-[var(--site-control-glass)] px-3 py-1.5 text-xs font-semibold text-text transition-colors duration-150 hover:border-border-strong hover:bg-[var(--site-control-glass-hover)]"
              >
                <Lightbulb aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-brand-red" />
                <span className="min-w-0 truncate leading-snug">{messages.footer.tipsForUs}</span>
              </Link>
              <Link
                href="/contact"
                onClick={onClose}
                className="col-span-2 flex min-h-9 items-center gap-2 rounded-[12px] border border-border bg-[var(--site-control-glass)] px-3 py-1.5 text-xs font-semibold text-text transition-colors duration-150 hover:border-border-strong hover:bg-[var(--site-control-glass-hover)]"
              >
                <Mail aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-brand-red" />
                <span className="min-w-0 truncate leading-snug">{messages.footer.contact}</span>
              </Link>
            </div>

            {/* Legal */}
            <div className="flex items-center justify-between gap-2 px-1 pt-1 text-xs text-muted">
              <span className="text-[10px] font-bold tracking-[0.08em] uppercase">
                {messages.header.legalHeading}
              </span>
              <div className="flex items-center gap-2">
                <Link
                  href="/privacy"
                  onClick={onClose}
                  className="inline-flex min-h-7 items-center px-1 transition-colors hover:text-text"
                >
                  {messages.footer.privacy}
                </Link>
                <span aria-hidden="true">•</span>
                <Link
                  href="/terms"
                  onClick={onClose}
                  className="inline-flex min-h-7 items-center px-1 transition-colors hover:text-text"
                >
                  {messages.footer.terms}
                </Link>
              </div>
            </div>
          </nav>

          {/* G. Reader Preferences & Social Engagement (scrolls naturally on short screens, anchors low on tall screens) */}
          <div className="mt-auto space-y-2.5 border-t border-border pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <div className="flex items-center justify-between gap-3">
              <LanguageSwitcher compact className="flex-1" />
              <ThemeToggle className="h-10 w-10" />
            </div>

            {configuredSocials.length > 0 && (
              <div className="flex items-center justify-center gap-2">
                {configuredSocials.map(([network, href, label]) => (
                  <a
                    key={network}
                    href={href!.trim()}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={label}
                    className="btn-press inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-[var(--site-control-glass)] text-muted transition-colors hover:border-border-strong hover:bg-[var(--site-control-glass-hover)] hover:text-text"
                  >
                    <DrawerSocialIcon network={network} />
                  </a>
                ))}
              </div>
            )}

            <Link
              href={settings.subscribeUrl || "/contact"}
              onClick={onClose}
              className={getPillClassName(
                "red",
                "md",
                "btn-press btn-shine h-11 w-full rounded-pill font-bold"
              )}
            >
              {locale === "en" && settings.subscribeText?.trim()
                ? settings.subscribeText.trim()
                : messages.header.subscribe}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
