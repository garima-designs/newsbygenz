"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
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
import type { CategoryConfig, CategorySlug } from "@/types";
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

const DRAWER_TRANSITION_MS = 320;

function resolveCategoryDotProps(category: CategoryConfig | undefined): {
  className: string;
  style?: CSSProperties;
} {
  const color = category?.color?.trim();
  if (!color || color === "brand-blue") return { className: "bg-brand-blue" };
  if (color === "brand-red") return { className: "bg-brand-red" };
  if (color === "brand-yellow") return { className: "bg-brand-yellow" };
  if (color === "brand-navy") return { className: "bg-brand-navy" };
  if (/^#[0-9a-f]{3,6}$/i.test(color)) {
    return { className: "bg-brand-blue", style: { backgroundColor: color } };
  }
  return { className: "bg-brand-blue" };
}

function MoreTileIcon({ kind }: { kind: "tips" | "careers" | "staff" | "contact" }) {
  switch (kind) {
    case "tips":
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className="h-4 w-4 shrink-0 text-brand-red"
        >
          <path d="M9 18h6M10 22h4M15.09 14c.18-.98.65-1.74 1.41-2.5A4.65 4.65 0 0 0 18 8 6 6 0 0 0 6 8c0 1 .23 2.23 1.5 3.5A4.61 4.61 0 0 1 8.91 14" />
        </svg>
      );
    case "careers":
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className="h-4 w-4 shrink-0 text-brand-blue"
        >
          <rect width="20" height="14" x="2" y="7" rx="2" />
          <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
        </svg>
      );
    case "staff":
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className="h-4 w-4 shrink-0 text-brand-blue"
        >
          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      );
    case "contact":
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className="h-4 w-4 shrink-0 text-brand-red"
        >
          <rect width="20" height="16" x="2" y="4" rx="2" />
          <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
        </svg>
      );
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
  const categoryBySlug = new Map(orderedCategories.map((c) => [c.slug, c]));

  const [searchValue, setSearchValue] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [drawerActiveIdx, setDrawerActiveIdx] = useState(-1);
  const [savedOpen, setSavedOpen] = useState(false);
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
  const scrollListRef = useRef<HTMLDivElement>(null);
  const wasOpenRef = useRef(false);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const [scrollFade, setScrollFade] = useState<{ top: boolean; bottom: boolean }>({
    top: false,
    bottom: false,
  });

  useEffect(() => {
    const el = scrollListRef.current;
    if (!open || !el) return;

    function syncScrollFade() {
      const node = scrollListRef.current;
      if (!node) return;
      const top = node.scrollTop > 4;
      const bottom = node.scrollTop + node.clientHeight < node.scrollHeight - 4;
      setScrollFade((prev) =>
        prev.top === top && prev.bottom === bottom ? prev : { top, bottom }
      );
    }

    const rafId = window.requestAnimationFrame(syncScrollFade);
    el.addEventListener("scroll", syncScrollFade, { passive: true });
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(syncScrollFade) : null;
    ro?.observe(el);

    return () => {
      window.cancelAnimationFrame(rafId);
      el.removeEventListener("scroll", syncScrollFade);
      ro?.disconnect();
    };
  }, [open, orderedCategories.length]);

  // Unmount panel cleanly after mirrored exit animation finishes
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
      requestAnimationFrame(() => {
        target?.focus();
      });

      return () => {
        document.body.style.overflow = previousOverflow;
      };
    }

    if (wasOpenRef.current) {
      wasOpenRef.current = false;
      returnFocusRef.current?.focus();
    }
  }, [open, focusSearchOnOpen, returnFocusRef]);

  // ESC to close + Tab focus trap inside drawer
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

      {/* Backdrop */}
      <div
        aria-hidden="true"
        onClick={onClose}
        className={cn(
          "fixed inset-0 bg-bg/70 backdrop-blur-sm",
          closing ? "motion-drawer-backdrop-out" : "motion-drawer-backdrop"
        )}
      />

      {/* Slide-in Panel */}
      <div
        ref={drawerRef}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className={cn(
          "relative z-10 flex h-full w-[min(92vw,400px)] flex-col border-r border-border bg-surface-glass-strong shadow-glass backdrop-blur-glass before:pointer-events-none before:absolute before:inset-y-0 before:-left-6 before:w-6 before:bg-surface-glass-strong before:content-['']",
          closing ? "motion-drawer-panel-out" : "motion-drawer-panel"
        )}
      >
        {/* Top Header Row */}
        <div className="flex shrink-0 items-center justify-between gap-[var(--space-3)] border-b border-border pt-[max(0.5rem,env(safe-area-inset-top))] pr-[var(--space-4)] pb-2 pl-[max(var(--space-4),env(safe-area-inset-left))]">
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
              width={164}
              darkSurface="glow"
              customSrc={settings.logoLightUrl}
              customDarkSrc={settings.logoDarkUrl}
            />
          </Link>
          <IconButton
            ref={closeButtonRef}
            aria-label={messages.header.menuCloseAria}
            onClick={onClose}
            className="h-10 w-10"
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
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </IconButton>
        </div>

        {/* Scrollable List Area (compact so all groups fit at 900px height without scrolling; vertical fade masks when overflowing on shorter screens) */}
        <div
          ref={scrollListRef}
          style={
            scrollFade.top && scrollFade.bottom
              ? {
                  maskImage:
                    "linear-gradient(to bottom, transparent 0%, #000 18px, #000 calc(100% - 18px), transparent 100%)",
                  WebkitMaskImage:
                    "linear-gradient(to bottom, transparent 0%, #000 18px, #000 calc(100% - 18px), transparent 100%)",
                }
              : scrollFade.top
                ? {
                    maskImage: "linear-gradient(to bottom, transparent 0%, #000 18px, #000 100%)",
                    WebkitMaskImage:
                      "linear-gradient(to bottom, transparent 0%, #000 18px, #000 100%)",
                  }
                : scrollFade.bottom
                  ? {
                      maskImage:
                        "linear-gradient(to bottom, #000 0%, #000 calc(100% - 18px), transparent 100%)",
                      WebkitMaskImage:
                        "linear-gradient(to bottom, #000 0%, #000 calc(100% - 18px), transparent 100%)",
                    }
                  : undefined
          }
          className="min-h-0 flex-1 space-y-1.5 overflow-y-auto overscroll-contain pt-2 pr-[var(--space-4)] pb-1.5 pl-[max(var(--space-4),env(safe-area-inset-left))]"
        >
          {/* Search Bar (44px) + Live 250ms Suggestions */}
          <div className="space-y-1.5">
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
                className="pointer-events-none absolute left-3.5 h-4 w-4 text-muted"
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
                className="h-11 w-full rounded-[var(--radius-control)] border border-border bg-surface-glass pr-9 pl-10 text-sm text-text placeholder:text-muted focus:border-border-strong focus:outline-none"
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
                  className="btn-press absolute right-1.5 inline-flex h-7 w-7 items-center justify-center rounded-[8px] text-muted transition-colors hover:bg-surface-muted hover:text-text"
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
                    <path d="M18 6 6 18M6 6l12 12" />
                  </svg>
                </button>
              )}
            </form>

            {(searchValue.trim().length > 0 ||
              (searchFocused && drawerRecentSearches.length > 0)) && (
              <div className="rounded-[var(--radius-control)] border border-border bg-surface p-2 shadow-card">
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
                        {locale === "hi" ? "साफ करें" : "Clear"}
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
                  <p className="px-2 py-1.5 text-xs text-muted">
                    {messages.search.noResultsTitle}
                  </p>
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

          {/* Sections Group: 01..07 numbered 52px rows */}
          <nav
            aria-label={messages.header.drawerNavAria}
            className={cn(
              "space-y-0.5 border-t border-border pt-2",
              !closing && "motion-drawer-stagger"
            )}
          >
            <div className="flex items-center justify-between px-[var(--space-2)] pb-1">
              <p className="text-meta text-muted">{messages.header.sectionsHeading}</p>
              <LiveDate className="text-xs font-medium text-muted" />
            </div>

            {navItems
              .filter((item) => !item.isHome)
              .map((item, idx) => {
                const isActive = isNavItemActive(pathname, item.href, activeArticleCategory);
                const cat = categoryBySlug.get(item.id);
                const dot = resolveCategoryDotProps(cat);
                const rowNumber = String(idx + 1).padStart(2, "0");

                return (
                  <Link
                    key={item.id}
                    href={item.href}
                    lang={isHindi ? "hi" : "en"}
                    onClick={onClose}
                    aria-current={isActive ? "page" : undefined}
                    style={{ "--drawer-idx": idx } as CSSProperties}
                    className={cn(
                      "group relative flex h-[52px] items-center justify-between gap-[var(--space-3)] rounded-[var(--radius-control)] px-[var(--space-3)] font-heading text-[14.5px] font-semibold transition-[background-color,color,transform] duration-200 ease-[var(--ease-out)] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100",
                      isHindi && "leading-[1.45] tracking-normal",
                      isActive
                        ? "border border-[var(--nav-active-border)] bg-[var(--nav-active-bg)] font-bold text-[var(--nav-active-text)]"
                        : "text-text hover:bg-[var(--nav-hover-bg)]"
                    )}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      {isActive && (
                        <span
                          aria-hidden="true"
                          className="h-6 w-[3px] shrink-0 rounded-full [background:var(--gradient-accent)]"
                        />
                      )}
                      <span className="w-5 shrink-0 font-mono text-[11px] font-bold text-muted tabular-nums">
                        {rowNumber}
                      </span>
                      <span
                        aria-hidden="true"
                        className={cn("h-2.5 w-2.5 shrink-0 rounded-full", dot.className)}
                        style={dot.style}
                      />
                      <span className="min-w-0 truncate leading-snug">{item.label}</span>
                    </span>
                    <span
                      aria-hidden="true"
                      className="text-xs text-muted transition-transform duration-200 group-hover:translate-x-1 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0"
                    >
                      →
                    </span>
                  </Link>
                );
              })}
          </nav>

          {/* Quick-Links 2x2 Grid + Saved Articles + Compact Info Line */}
          <nav
            aria-label={messages.header.drawerSecondaryAria}
            className={cn(
              "space-y-2 border-t border-border pt-2",
              !closing && "motion-drawer-stagger"
            )}
          >
            <div
              style={{ "--drawer-idx": 7 } as CSSProperties}
              className="grid grid-cols-2 gap-1.5"
            >
              <Link
                href="/tips"
                onClick={onClose}
                className="flex min-h-10 items-center gap-[var(--space-2)] rounded-[var(--radius-control)] border border-border bg-surface-glass px-[var(--space-3)] py-1.5 text-xs font-semibold text-text transition-[background-color,border-color,transform] duration-150 hover:border-border-strong hover:bg-surface-muted/70 active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100"
              >
                <MoreTileIcon kind="tips" />
                <span className="min-w-0 leading-snug">{messages.footer.tipsForUs}</span>
              </Link>
              <Link
                href="/careers"
                onClick={onClose}
                className="flex min-h-10 items-center gap-[var(--space-2)] rounded-[var(--radius-control)] border border-border bg-surface-glass px-[var(--space-3)] py-1.5 text-xs font-semibold text-text transition-[background-color,border-color,transform] duration-150 hover:border-border-strong hover:bg-surface-muted/70 active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100"
              >
                <MoreTileIcon kind="careers" />
                <span className="min-w-0 leading-snug">{messages.footer.career}</span>
              </Link>
              <Link
                href="/staff"
                onClick={onClose}
                className="flex min-h-10 items-center gap-[var(--space-2)] rounded-[var(--radius-control)] border border-border bg-surface-glass px-[var(--space-3)] py-1.5 text-xs font-semibold text-text transition-[background-color,border-color,transform] duration-150 hover:border-border-strong hover:bg-surface-muted/70 active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100"
              >
                <MoreTileIcon kind="staff" />
                <span className="min-w-0 leading-snug">{messages.footer.staff}</span>
              </Link>
              <Link
                href="/contact"
                onClick={onClose}
                className="flex min-h-10 items-center gap-[var(--space-2)] rounded-[var(--radius-control)] border border-border bg-surface-glass px-[var(--space-3)] py-1.5 text-xs font-semibold text-text transition-[background-color,border-color,transform] duration-150 hover:border-border-strong hover:bg-surface-muted/70 active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100"
              >
                <MoreTileIcon kind="contact" />
                <span className="min-w-0 leading-snug">{messages.footer.contact}</span>
              </Link>
            </div>

            {/* Saved Articles Row with live count badge */}
            <div style={{ "--drawer-idx": 8 } as CSSProperties}>
              <div className="flex items-center gap-[var(--space-2)]">
                <Link
                  href="/saved"
                  onClick={onClose}
                  className="flex h-11 flex-1 items-center justify-between gap-[var(--space-3)] rounded-[var(--radius-control)] border border-border bg-surface-glass px-[var(--space-3)] text-left text-xs font-semibold text-text transition-[background-color,border-color] duration-150 hover:border-border-strong hover:bg-surface-muted/70 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  <span className="flex items-center gap-2.5">
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth={2}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                      className="h-4 w-4 shrink-0 text-brand-blue"
                    >
                      <path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z" />
                    </svg>
                    <span>{messages.header.savedArticles}</span>
                  </span>
                  <span className="inline-flex min-w-6 items-center justify-center rounded-pill bg-brand-blue/15 px-2 py-0.5 text-[11px] font-bold text-brand-blue tabular-nums dark:bg-brand-blue/30 dark:text-on-brand">
                    {savedSlugs.length}
                  </span>
                </Link>
                <button
                  type="button"
                  aria-expanded={savedOpen}
                  aria-label={messages.header.savedArticles}
                  onClick={() => setSavedOpen((prev) => !prev)}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--radius-control)] border border-border bg-surface-glass text-muted hover:border-border-strong hover:text-text"
                >
                  <span aria-hidden="true" className="text-xs">
                    {savedOpen ? "▲" : "▼"}
                  </span>
                </button>
              </div>

              {savedOpen && (
                <div className="mt-1.5 space-y-1.5 rounded-[var(--radius-control)] border border-border bg-surface/80 p-2 text-xs">
                  {savedSlugs.length === 0 ? (
                    <p className="px-1 py-1 text-muted">{messages.header.noSavedArticles}</p>
                  ) : (
                    <Link
                      href="/saved"
                      onClick={onClose}
                      className="block rounded-[8px] px-2 py-1.5 font-semibold text-brand-blue transition-colors hover:bg-surface-muted/75"
                    >
                      {messages.header.viewAllSaved} ({savedSlugs.length}) →
                    </Link>
                  )}
                </div>
              )}
            </div>

            {/* Compact Info & Legal Links */}
            <div
              style={{ "--drawer-idx": 9 } as CSSProperties}
              className="flex items-center gap-[var(--space-2)] border-t border-border pt-1.5 text-xs text-muted"
            >
              <Link
                href="/about"
                onClick={onClose}
                className="inline-flex min-h-7 items-center px-[var(--space-1)] transition-colors hover:text-text"
              >
                {messages.nav.aboutUs}
              </Link>
              <span aria-hidden="true">•</span>
              <Link
                href="/privacy"
                onClick={onClose}
                className="inline-flex min-h-7 items-center px-[var(--space-1)] transition-colors hover:text-text"
              >
                {messages.footer.privacy}
              </Link>
              <span aria-hidden="true">•</span>
              <Link
                href="/terms"
                onClick={onClose}
                className="inline-flex min-h-7 items-center px-[var(--space-1)] transition-colors hover:text-text"
              >
                {messages.footer.terms}
              </Link>
            </div>
          </nav>
        </div>

        {/* Sticky Bottom Utilities Bar */}
        <div className="shrink-0 space-y-1.5 border-t border-border bg-surface-glass-strong/95 pt-2 pr-[var(--space-4)] pb-[max(0.625rem,env(safe-area-inset-bottom))] pl-[max(var(--space-4),env(safe-area-inset-left))] backdrop-blur-glass">
          <div className="flex items-center justify-between gap-[var(--space-3)]">
            <LanguageSwitcher compact className="h-10 flex-1" />
            <ThemeToggle className="h-10 w-10" />
          </div>

          {configuredSocials.length > 0 && (
            <div className="flex items-center justify-center gap-1.5">
              {configuredSocials.map(([network, href, label]) => (
                <a
                  key={network}
                  href={href!.trim()}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={label}
                  className="btn-press inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-control)] border border-border bg-surface-glass text-muted transition-colors hover:border-border-strong hover:text-text"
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
              "btn-press btn-shine h-10 w-full rounded-[var(--radius-control)] font-bold"
            )}
          >
            {locale === "en" && settings.subscribeText?.trim()
              ? settings.subscribeText.trim()
              : messages.header.subscribe}
          </Link>
        </div>
      </div>
    </div>
  );
}
