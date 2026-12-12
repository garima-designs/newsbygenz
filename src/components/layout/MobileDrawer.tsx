"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent, type RefObject } from "react";
import { Logo } from "@/components/brand/Logo";
import { useSiteSettings } from "@/components/providers/SiteSettingsContext";
import { HomeIcon } from "@/components/ui/HomeIcon";
import { IconButton } from "@/components/ui/IconButton";
import { getPillClassName } from "@/components/ui/Pill";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { useLocale, useMessages } from "@/i18n/context";
import { CATEGORIES, resolveCategoryDisplayName } from "@/lib/categories.config";
import { getPrimaryNavItems, isNavItemActive, triggerHomeReset } from "@/lib/navigation";
import { SITE_CONFIG } from "@/lib/site.config";
import { cn } from "@/lib/utils";
import type { CategorySlug } from "@/types";
import { LanguageSwitcher } from "./LanguageSwitcher";

interface MobileDrawerProps {
  open: boolean;
  onClose: () => void;
  focusSearchOnOpen?: boolean;
  returnFocusRef: RefObject<HTMLButtonElement | null>;
}

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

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
  const drawerRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const wasOpenRef = useRef(false);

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
    if (!open) return;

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
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      id="mobile-nav-drawer"
      className="fixed inset-0 z-[var(--z-drawer)] flex h-[100dvh]"
      role="dialog"
      aria-modal="true"
      aria-label={messages.header.drawerAria}
    >
      {/* Backdrop */}
      <div
        aria-hidden="true"
        onClick={onClose}
        className="motion-drawer-backdrop fixed inset-0 bg-bg/70 backdrop-blur-sm"
      />

      {/* Slide-in Panel */}
      <div
        ref={drawerRef}
        className="motion-drawer-panel relative z-10 flex h-full w-full max-w-[340px] flex-col justify-between overflow-y-auto border-r border-border bg-surface-glass-strong pt-[max(1.25rem,env(safe-area-inset-top))] pr-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pl-[max(1.25rem,env(safe-area-inset-left))] shadow-glass backdrop-blur-glass"
      >
        <div className="space-y-6">
          {/* Top bar */}
          <div className="flex items-center justify-between gap-3 border-b border-border pb-4">
            <Link
              href="/"
              onClick={(event) => {
                triggerHomeReset(pathname, event);
                onClose();
              }}
              aria-label={messages.header.homeAria}
              className="inline-flex min-h-11 items-center rounded-[12px]"
            >
              <Logo variant="horizontal" width={144} darkSurface="glow" />
            </Link>
            <IconButton
              ref={closeButtonRef}
              aria-label={messages.header.menuCloseAria}
              onClick={onClose}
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

          {/* Search */}
          <form
            role="search"
            onSubmit={(event: FormEvent) => {
              event.preventDefault();
              const trimmed = searchValue.trim();
              if (!trimmed) return;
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
              type="search"
              value={searchValue}
              onChange={(event) => setSearchValue(event.target.value)}
              placeholder={messages.header.searchPlaceholder}
              className="min-h-11 w-full rounded-pill border border-border bg-surface-glass pr-4 pl-10 text-sm text-text placeholder:text-muted"
            />
          </form>

          {/* Categories */}
          <nav
            aria-label={messages.header.drawerNavAria}
            className="motion-drawer-stagger space-y-1.5"
          >
            <p className="text-meta px-2 pb-1 text-muted">{messages.header.sectionsHeading}</p>
            {getPrimaryNavItems(
              messages.nav.home,
              Object.fromEntries(
                orderedCategories.map((category) => [
                  category.slug,
                  resolveCategoryDisplayName(
                    category.slug,
                    locale,
                    orderedCategories,
                    messages.categories
                  ),
                ])
              ) as Partial<Record<CategorySlug, string>>,
              orderedCategories
            ).map((item) => {
              const isActive = isNavItemActive(pathname, item.href, activeArticleCategory);
              return (
                <Link
                  key={item.id}
                  href={item.href}
                  onClick={(event) => {
                    if (item.isHome) {
                      triggerHomeReset(pathname, event);
                    }
                    onClose();
                  }}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "flex min-h-11 items-center justify-between rounded-pill px-4 py-2 font-heading text-base font-semibold transition-colors motion-reduce:transition-none",
                    isActive
                      ? "bg-brand-blue text-on-brand shadow-card"
                      : "text-text hover:bg-surface-glass"
                  )}
                >
                  <span className="inline-flex items-center gap-2.5">
                    {item.isHome && <HomeIcon className="h-4 w-4 shrink-0" />}
                    <span>{item.label}</span>
                  </span>
                  <span className="text-xs opacity-70" aria-hidden="true">
                    →
                  </span>
                </Link>
              );
            })}
          </nav>

          {/* Secondary Company & Legal Links */}
          <nav
            aria-label={messages.header.drawerSecondaryAria}
            className="space-y-1.5 border-t border-border pt-4"
          >
            <p className="text-meta px-2 pb-1 text-muted">{messages.header.moreHeading}</p>
            <Link
              href="/about"
              onClick={onClose}
              aria-current={isNavItemActive(pathname, "/about") ? "page" : undefined}
              className={cn(
                "flex min-h-11 items-center justify-between rounded-pill px-4 py-2 font-heading text-base font-semibold transition-colors motion-reduce:transition-none",
                isNavItemActive(pathname, "/about")
                  ? "bg-brand-blue text-on-brand shadow-card"
                  : "text-text hover:bg-surface-glass"
              )}
            >
              <span className="inline-flex items-center gap-2.5">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                  className="h-4 w-4 shrink-0"
                >
                  <circle cx="12" cy="12" r="10" />
                  <path d="M12 16v-4" />
                  <path d="M12 8h.01" />
                </svg>
                <span>{messages.nav.aboutUs}</span>
              </span>
              <span className="text-xs opacity-70" aria-hidden="true">
                →
              </span>
            </Link>

            <div className="flex flex-wrap gap-x-4 gap-y-1 px-4 pt-1 text-xs text-muted">
              <Link
                href="/tips"
                onClick={onClose}
                className="inline-flex min-h-11 items-center hover:text-text"
              >
                {messages.footer.tipsForUs}
              </Link>
              <Link
                href="/careers"
                onClick={onClose}
                className="inline-flex min-h-11 items-center hover:text-text"
              >
                {messages.footer.career}
              </Link>
              <Link
                href="/staff"
                onClick={onClose}
                className="inline-flex min-h-11 items-center hover:text-text"
              >
                {messages.footer.staff}
              </Link>
              <a
                href={`mailto:${SITE_CONFIG.contactEmail}`}
                onClick={onClose}
                className="inline-flex min-h-11 items-center hover:text-text"
              >
                {messages.footer.contact}
              </a>
              <Link
                href="/privacy"
                onClick={onClose}
                className="inline-flex min-h-11 items-center hover:text-text"
              >
                {messages.footer.privacy}
              </Link>
              <Link
                href="/terms"
                onClick={onClose}
                className="inline-flex min-h-11 items-center hover:text-text"
              >
                {messages.footer.terms}
              </Link>
            </div>
          </nav>
        </div>

        {/* Bottom utilities */}
        <div className="mt-6 space-y-4 border-t border-border pt-5">
          <div className="flex items-center justify-between gap-3">
            <LanguageSwitcher compact className="flex-1" />
            <ThemeToggle />
          </div>

          <Link
            href={settings.subscribeUrl || "/contact"}
            onClick={onClose}
            className={getPillClassName(
              "red",
              "md",
              "btn-press btn-shine min-h-11 w-full font-bold"
            )}
          >
            {settings.subscribeText || messages.header.subscribe}
          </Link>
        </div>
      </div>
    </div>
  );
}
