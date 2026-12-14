"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { useSiteSettings } from "@/components/providers/SiteSettingsContext";
import { SafeImage } from "@/components/ui/SafeImage";
import { renderHighlightedText } from "@/features/search/highlightText";
import { useLiveSearchSuggestions } from "@/features/search/useLiveSearchSuggestions";
import { useLocale, useMessages } from "@/i18n/context";
import { localized } from "@/i18n/localized";
import { formatMessage } from "@/i18n/messages";
import { resolveCategoryDisplayName } from "@/lib/categories.config";
import { formatReadTime } from "@/lib/formatters";
import { cn } from "@/lib/utils";

interface ExpandableSearchProps {
  onExpandedChange?: (expanded: boolean) => void;
}

export function ExpandableSearch({ onExpandedChange }: ExpandableSearchProps) {
  const router = useRouter();
  const { locale } = useLocale();
  const messages = useMessages();
  const { activeCategories } = useSiteSettings();
  const listboxId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const [expanded, setExpandedState] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(-1);

  const {
    articles: suggestions,
    matchingCategories,
    recentSearches,
    saveSearch,
    clearRecent,
  } = useLiveSearchSuggestions(query, expanded, 250);

  const setExpanded = useCallback(
    (next: boolean) => {
      setExpandedState(next);
      onExpandedChange?.(next);
      if (!next) {
        setDropdownOpen(false);
        setActiveIndex(-1);
      }
    },
    [onExpandedChange]
  );

  // Collapse on click outside when empty, and close dropdown regardless
  useEffect(() => {
    function handlePointerDown(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setDropdownOpen(false);
        setActiveIndex(-1);
        if (!query.trim()) {
          setExpanded(false);
        }
      }
    }

    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, [query, setExpanded]);

  function openAndFocus() {
    setExpanded(true);
    setDropdownOpen(true);
    requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
  }

  function handleClear() {
    setQuery("");
    setActiveIndex(-1);
    setDropdownOpen(recentSearches.length > 0);
    inputRef.current?.focus();
  }

  function navigateToSearch(targetQuery?: string) {
    const trimmed = (targetQuery ?? query).trim();
    if (!trimmed) return;
    saveSearch(trimmed);
    setExpanded(false);
    inputRef.current?.blur();
    router.push(`/search?q=${encodeURIComponent(trimmed)}`);
  }

  const hasQuery = query.trim().length > 0;
  const totalNavigable = hasQuery
    ? matchingCategories.length + suggestions.length + (suggestions.length > 0 ? 1 : 0)
    : recentSearches.length;

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (activeIndex >= 0) {
      if (!hasQuery && recentSearches[activeIndex]) {
        navigateToSearch(recentSearches[activeIndex]);
        return;
      }
      if (hasQuery) {
        if (activeIndex < matchingCategories.length) {
          const cat = matchingCategories[activeIndex];
          setExpanded(false);
          inputRef.current?.blur();
          router.push(`/${cat.slug}`);
          return;
        }
        const articleIdx = activeIndex - matchingCategories.length;
        if (articleIdx >= 0 && suggestions[articleIdx]) {
          const selected = suggestions[articleIdx];
          saveSearch(query.trim());
          setExpanded(false);
          inputRef.current?.blur();
          router.push(`/article/${selected.slug}`);
          return;
        }
      }
    }
    navigateToSearch();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      setExpanded(false);
      inputRef.current?.blur();
      return;
    }

    if (!dropdownOpen || totalNavigable === 0) return;

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((prev) => (prev + 1) % totalNavigable);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((prev) => (prev - 1 + totalNavigable) % totalNavigable);
    }
  }

  const showDropdown = expanded && dropdownOpen && (hasQuery || recentSearches.length > 0);

  const activeOptionId = activeIndex >= 0 ? `${listboxId}-opt-${activeIndex}` : undefined;

  return (
    <div
      ref={containerRef}
      className="relative h-11 w-11 shrink-0 min-[1400px]:w-[210px] xl:w-[168px]"
    >
      <form
        role="search"
        onSubmit={handleSubmit}
        className={cn(
          "absolute top-0 right-0 z-30 transition-[box-shadow,transform,opacity] duration-200 ease-out motion-reduce:transition-none",
          expanded
            ? "w-[min(390px,calc(100vw-280px))] xl:w-[min(430px,calc(100vw-340px))]"
            : "w-11 shrink-0 min-[1400px]:w-[196px] xl:w-[158px]"
        )}
      >
        <div
          className={cn(
            "relative flex h-11 w-full items-center overflow-hidden rounded-pill border bg-[var(--site-control-glass)] shadow-card backdrop-blur-md transition-colors duration-200 motion-reduce:transition-none",
            expanded
              ? "border-border-strong bg-[var(--site-card-glass-hover)] shadow-glass"
              : "border-border hover:border-border-strong hover:bg-[var(--site-control-glass-hover)]"
          )}
        >
          {/* Tablet collapsed icon button trigger */}
          {!expanded && (
            <button
              type="button"
              onClick={openAndFocus}
              aria-label={messages.header.searchLabel}
              className="flex h-full w-full items-center justify-center text-text xl:hidden"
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
            </button>
          )}

          {/* Leading search icon inside input */}
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className={cn(
              "pointer-events-none absolute left-3.5 h-4 w-4 text-muted",
              !expanded && "hidden xl:block"
            )}
          >
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.3-4.3" />
          </svg>

          <label htmlFor="header-search" className="sr-only">
            {messages.header.searchLabel}
          </label>
          <input
            ref={inputRef}
            id="header-search"
            type="text"
            role="combobox"
            aria-expanded={showDropdown}
            aria-controls={listboxId}
            aria-autocomplete="list"
            aria-activedescendant={activeOptionId}
            value={query}
            placeholder={messages.header.searchPlaceholder}
            onFocus={() => {
              setExpanded(true);
              setDropdownOpen(true);
            }}
            onClick={() => {
              setExpanded(true);
              setDropdownOpen(true);
            }}
            onChange={(event) => {
              const nextValue = event.target.value;
              setQuery(nextValue);
              setDropdownOpen(true);
              setActiveIndex(-1);
            }}
            onKeyDown={handleKeyDown}
            className={cn(
              "h-full w-full bg-transparent pl-10 text-sm text-text placeholder:text-muted focus:outline-none",
              hasQuery ? "pr-9" : "pr-4",
              !expanded && "hidden xl:block"
            )}
          />

          {expanded && hasQuery && (
            <button
              type="button"
              onClick={handleClear}
              aria-label={messages.header.searchClearAria}
              className="absolute right-1.5 inline-flex h-7 w-7 items-center justify-center rounded-full text-muted transition-colors hover:bg-surface-glass hover:text-text"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                className="h-3.5 w-3.5"
              >
                <path d="M18 6 6 18M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>

        {/* Live Suggestions & Recent Searches Dropdown */}
        {showDropdown && (
          <div
            id={listboxId}
            role="listbox"
            aria-label={messages.search.suggestionsAria}
            className="mt-2 max-h-[70vh] overflow-y-auto rounded-card-sm border border-border bg-surface-glass-strong p-2 shadow-glass backdrop-blur-glass"
          >
            {!hasQuery ? (
              <div>
                <div className="flex items-center justify-between px-2 py-1">
                  <span className="text-[11px] font-bold tracking-wider text-muted uppercase">
                    {messages.search.recentSearches}
                  </span>
                  <button
                    type="button"
                    onClick={clearRecent}
                    className="text-[11px] font-semibold text-muted hover:text-brand-red"
                  >
                    {locale === "hi" ? "साफ करें" : "Clear"}
                  </button>
                </div>
                <div className="mt-1 space-y-0.5">
                  {recentSearches.map((term, index) => {
                    const isActive = index === activeIndex;
                    return (
                      <button
                        key={term}
                        id={`${listboxId}-opt-${index}`}
                        type="button"
                        role="option"
                        aria-selected={isActive}
                        onClick={() => navigateToSearch(term)}
                        className={cn(
                          "flex w-full items-center justify-between rounded-thumb px-3 py-2 text-left text-xs font-medium transition-colors",
                          isActive
                            ? "bg-brand-blue text-on-brand"
                            : "text-text hover:bg-surface-glass"
                        )}
                      >
                        <span className="truncate">{term}</span>
                        <span aria-hidden="true" className="text-[11px] opacity-70">
                          ↗
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : matchingCategories.length === 0 && suggestions.length === 0 ? (
              <p className="px-3 py-2.5 text-xs text-muted">{messages.search.noResultsTitle}</p>
            ) : (
              <div className="space-y-1.5">
                {matchingCategories.length > 0 && (
                  <div className="border-b border-border pb-2">
                    <p className="px-2 pb-1 text-[10px] font-bold tracking-wider text-muted uppercase">
                      {messages.search.matchingCategories}
                    </p>
                    <div className="flex flex-wrap gap-1.5 px-1.5">
                      {matchingCategories.map((cat, idx) => {
                        const isActive = activeIndex === idx;
                        return (
                          <Link
                            key={cat.slug}
                            id={`${listboxId}-opt-${idx}`}
                            role="option"
                            aria-selected={isActive}
                            href={`/${cat.slug}`}
                            onClick={() => setExpanded(false)}
                            className={cn(
                              "rounded-pill border px-2.5 py-1 text-xs font-semibold transition-colors",
                              isActive
                                ? "border-brand-blue bg-brand-blue text-on-brand"
                                : "border-border bg-bg text-text hover:border-brand-blue"
                            )}
                          >
                            {cat.label}
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                )}

                {suggestions.map((article, idx) => {
                  const globalIndex = matchingCategories.length + idx;
                  const loc = localized(article, locale);
                  const categoryLabel = resolveCategoryDisplayName(
                    article.category,
                    locale,
                    activeCategories,
                    messages.categories
                  );
                  const isActive = globalIndex === activeIndex;

                  return (
                    <Link
                      key={article.id}
                      id={`${listboxId}-opt-${globalIndex}`}
                      role="option"
                      aria-selected={isActive}
                      href={`/article/${article.slug}`}
                      onClick={() => {
                        saveSearch(query.trim());
                        setExpanded(false);
                      }}
                      className={cn(
                        "flex items-center gap-3 rounded-thumb px-2.5 py-2 transition-colors motion-reduce:transition-none",
                        isActive
                          ? "bg-brand-blue text-on-brand"
                          : "text-text hover:bg-surface-glass"
                      )}
                    >
                      <div className="relative h-11 w-14 shrink-0 overflow-hidden rounded-[8px] bg-bg-elevated">
                        <SafeImage
                          src={article.thumbnail.src}
                          alt={article.thumbnail.alt}
                          fill
                          sizes="56px"
                          className="object-cover"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <span className="line-clamp-1 block font-heading text-sm font-semibold">
                          {renderHighlightedText(loc.title, query)}
                        </span>
                        <span
                          className={cn(
                            "mt-0.5 block text-[11px] font-medium",
                            isActive ? "text-on-brand/85" : "text-muted"
                          )}
                        >
                          {categoryLabel} · {formatReadTime(article.readTimeMinutes, locale)}
                        </span>
                      </div>
                    </Link>
                  );
                })}

                {suggestions.length > 0 && (
                  <button
                    id={`${listboxId}-opt-${matchingCategories.length + suggestions.length}`}
                    type="button"
                    role="option"
                    aria-selected={activeIndex === matchingCategories.length + suggestions.length}
                    onClick={() => navigateToSearch()}
                    className={cn(
                      "mt-1 flex w-full items-center justify-between rounded-thumb border-t border-border px-3 py-2 text-left text-xs font-semibold transition-colors",
                      activeIndex === matchingCategories.length + suggestions.length
                        ? "bg-brand-blue text-on-brand"
                        : "text-brand-red hover:bg-surface-glass"
                    )}
                  >
                    <span>
                      {formatMessage(messages.search.viewAllResults, { query: query.trim() })}
                    </span>
                    <span aria-hidden="true">→</span>
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </form>
    </div>
  );
}
