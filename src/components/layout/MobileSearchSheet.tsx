"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent, type RefObject } from "react";
import { useSiteSettings } from "@/components/providers/SiteSettingsContext";
import { IconButton } from "@/components/ui/IconButton";
import { SafeImage } from "@/components/ui/SafeImage";
import { renderHighlightedText } from "@/features/search/highlightText";
import { useLiveSearchSuggestions } from "@/features/search/useLiveSearchSuggestions";
import { useLocale, useMessages } from "@/i18n/context";
import { localized } from "@/i18n/localized";
import { formatMessage } from "@/i18n/messages";
import { resolveCategoryDisplayName } from "@/lib/categories.config";
import { formatReadTime } from "@/lib/formatters";

interface MobileSearchSheetProps {
  open: boolean;
  onClose: () => void;
  returnFocusRef: RefObject<HTMLButtonElement | null>;
}

export function MobileSearchSheet({ open, onClose, returnFocusRef }: MobileSearchSheetProps) {
  const router = useRouter();
  const { locale } = useLocale();
  const messages = useMessages();
  const { activeCategories } = useSiteSettings();
  const inputRef = useRef<HTMLInputElement>(null);
  const wasOpenRef = useRef(false);
  const [query, setQuery] = useState("");

  const {
    articles: results,
    matchingCategories,
    recentSearches,
    saveSearch,
    clearRecent,
  } = useLiveSearchSuggestions(query, open, 250);

  useEffect(() => {
    if (open) {
      wasOpenRef.current = true;
      const previousOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      requestAnimationFrame(() => inputRef.current?.focus());

      return () => {
        document.body.style.overflow = previousOverflow;
      };
    }

    if (wasOpenRef.current) {
      wasOpenRef.current = false;
      returnFocusRef.current?.focus();
    }
  }, [open, returnFocusRef]);

  useEffect(() => {
    if (!open) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const trimmed = query.trim();

  function navigateTo(term: string) {
    const clean = term.trim();
    if (!clean) return;
    saveSearch(clean);
    onClose();
    router.push(`/search?q=${encodeURIComponent(clean)}`);
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    navigateTo(trimmed);
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={messages.header.searchLabel}
      className="fixed inset-0 z-[var(--z-drawer)] flex h-[100dvh] flex-col bg-bg/95 pt-[max(1rem,env(safe-area-inset-top))] pr-4 pb-[max(1rem,env(safe-area-inset-bottom))] pl-4 backdrop-blur-glass md:hidden"
    >
      <div className="flex items-center gap-2 border-b border-border pb-3">
        <form role="search" onSubmit={handleSubmit} className="relative flex flex-1 items-center">
          <label htmlFor="mobile-search-input" className="sr-only">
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
            ref={inputRef}
            id="mobile-search-input"
            type="text"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={messages.header.searchPlaceholder}
            className="h-11 w-full rounded-pill border border-border bg-surface-glass pr-9 pl-10 text-sm text-text placeholder:text-muted focus:border-border-strong focus:bg-surface-glass-strong focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                inputRef.current?.focus();
              }}
              aria-label={messages.header.searchClearAria}
              className="absolute right-2 inline-flex h-8 w-8 items-center justify-center rounded-full text-muted hover:text-text"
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

        <IconButton aria-label={messages.header.menuCloseAria} onClick={onClose}>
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

      <div className="mt-4 flex-1 overflow-y-auto">
        {!trimmed ? (
          <div className="space-y-4">
            {recentSearches.length > 0 && (
              <div>
                <div className="flex items-center justify-between px-1 pb-2">
                  <span className="text-xs font-bold tracking-wider text-muted uppercase">
                    {messages.search.recentSearches}
                  </span>
                  <button
                    type="button"
                    onClick={clearRecent}
                    className="text-xs font-semibold text-muted hover:text-brand-red"
                  >
                    {locale === "hi" ? "साफ करें" : "Clear"}
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {recentSearches.map((term) => (
                    <button
                      key={term}
                      type="button"
                      onClick={() => navigateTo(term)}
                      className="rounded-pill border border-border bg-surface-glass px-3.5 py-1.5 text-xs font-semibold text-text hover:border-brand-blue"
                    >
                      {term}
                    </button>
                  ))}
                </div>
              </div>
            )}
            <p className="text-body px-1 text-muted">{messages.search.emptyQueryHint}</p>
          </div>
        ) : matchingCategories.length === 0 && results.length === 0 ? (
          <div className="rounded-card-sm border border-border bg-surface p-5">
            <p className="font-heading text-base font-bold text-text">
              {messages.search.noResultsTitle}
            </p>
            <p className="text-body mt-1 text-muted">{messages.search.noResultsHint}</p>
          </div>
        ) : (
          <div className="space-y-3">
            {matchingCategories.length > 0 && (
              <div>
                <p className="mb-1.5 px-1 text-[11px] font-bold tracking-wider text-muted uppercase">
                  {messages.search.matchingCategories}
                </p>
                <div className="flex flex-wrap gap-2">
                  {matchingCategories.map((cat) => (
                    <Link
                      key={cat.slug}
                      href={`/${cat.slug}`}
                      onClick={onClose}
                      className="rounded-pill border border-border bg-surface-glass px-3 py-1.5 text-xs font-semibold text-text hover:border-brand-blue"
                    >
                      {cat.label}
                    </Link>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-2">
              {results.map((article) => {
                const loc = localized(article, locale);
                const categoryLabel = resolveCategoryDisplayName(
                  article.category,
                  locale,
                  activeCategories,
                  messages.categories
                );

                return (
                  <Link
                    key={article.id}
                    href={`/article/${article.slug}`}
                    onClick={() => {
                      saveSearch(trimmed);
                      onClose();
                    }}
                    className="flex items-center gap-3 rounded-card-sm border border-border bg-surface-glass p-2.5 transition-colors hover:border-border-strong hover:bg-surface-glass-strong"
                  >
                    <div className="relative h-14 w-20 shrink-0 overflow-hidden rounded-[10px] bg-bg-elevated">
                      <SafeImage
                        src={article.thumbnail.src}
                        alt={article.thumbnail.alt}
                        fill
                        sizes="80px"
                        className="object-cover"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <span className="line-clamp-2 block font-heading text-sm leading-snug font-bold text-text">
                        {renderHighlightedText(loc.title, query)}
                      </span>
                      <span className="text-meta mt-1 block text-muted">
                        {categoryLabel} · {formatReadTime(article.readTimeMinutes, locale)}
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => navigateTo(trimmed)}
              className="mt-3 flex min-h-11 w-full items-center justify-center rounded-pill bg-brand-blue px-4 text-sm font-bold text-on-brand"
            >
              {formatMessage(messages.search.viewAllResults, { query: trimmed })}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
