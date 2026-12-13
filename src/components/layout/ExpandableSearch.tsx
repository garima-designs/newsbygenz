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
import { useLocale, useMessages } from "@/i18n/context";
import { localized } from "@/i18n/localized";
import { formatMessage } from "@/i18n/messages";
import { resolveCategoryDisplayName } from "@/lib/categories.config";
import { formatReadTime } from "@/lib/formatters";
import { cn } from "@/lib/utils";
import type { Article } from "@/types";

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
  const [suggestions, setSuggestions] = useState<Article[]>([]);
  const [activeIndex, setActiveIndex] = useState(-1);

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

  // Debounced live suggestions fetch (200ms)
  useEffect(() => {
    const trimmed = query.trim();
    if (!expanded || !trimmed) {
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/search?q=${encodeURIComponent(trimmed)}&locale=${locale}&limit=5`,
          { signal: controller.signal }
        );
        if (!res.ok) return;
        const payload = (await res.json()) as { articles?: Article[] };
        if (!controller.signal.aborted) {
          setSuggestions(Array.isArray(payload.articles) ? payload.articles : []);
          setDropdownOpen(true);
          setActiveIndex(-1);
        }
      } catch {
        // Ignore abort errors
      }
    }, 200);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [expanded, locale, query]);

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
    requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
  }

  function handleClear() {
    setQuery("");
    setSuggestions([]);
    setDropdownOpen(false);
    setActiveIndex(-1);
    inputRef.current?.focus();
  }

  function navigateToSearch() {
    const trimmed = query.trim();
    if (!trimmed) return;
    setExpanded(false);
    inputRef.current?.blur();
    router.push(`/search?q=${encodeURIComponent(trimmed)}`);
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (activeIndex >= 0 && suggestions[activeIndex]) {
      const selected = suggestions[activeIndex];
      setExpanded(false);
      inputRef.current?.blur();
      router.push(`/article/${selected.slug}`);
      return;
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

    if (!dropdownOpen || suggestions.length === 0) return;

    const totalItems = suggestions.length + 1;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((prev) => (prev + 1) % totalItems);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((prev) => (prev - 1 + totalItems) % totalItems);
    }
  }

  const hasQuery = query.trim().length > 0;
  const activeOptionId =
    activeIndex >= 0
      ? activeIndex < suggestions.length
        ? `${listboxId}-option-${activeIndex}`
        : `${listboxId}-all`
      : undefined;

  return (
    <div ref={containerRef} className="relative h-11 w-11 shrink-0 xl:w-[210px]">
      <form
        role="search"
        onSubmit={handleSubmit}
        className={cn(
          "absolute top-0 right-0 z-30 transition-[box-shadow,transform,opacity] duration-200 ease-out motion-reduce:transition-none",
          expanded
            ? "w-[min(360px,calc(100vw-300px))] xl:w-[min(400px,calc(100vw-360px))]"
            : "w-11 xl:w-[210px]"
        )}
      >
        <div
          className={cn(
            "relative flex h-11 w-full items-center overflow-hidden rounded-[var(--radius-control)] border bg-surface-glass shadow-card backdrop-blur-glass transition-colors motion-reduce:transition-none",
            expanded
              ? "border-border-strong bg-surface-glass-strong shadow-glass"
              : "border-border hover:border-border-strong"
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
            aria-expanded={dropdownOpen && hasQuery}
            aria-controls={listboxId}
            aria-autocomplete="list"
            aria-activedescendant={activeOptionId}
            value={query}
            placeholder={messages.header.searchPlaceholder}
            onFocus={() => setExpanded(true)}
            onClick={() => setExpanded(true)}
            onChange={(event) => {
              const nextValue = event.target.value;
              setQuery(nextValue);
              if (!nextValue.trim()) {
                setSuggestions([]);
                setDropdownOpen(false);
                setActiveIndex(-1);
              }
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

        {/* Debounced Suggestions Dropdown */}
        {expanded && dropdownOpen && hasQuery && (
          <div
            id={listboxId}
            role="listbox"
            aria-label={messages.search.suggestionsAria}
            className="mt-2 overflow-hidden rounded-card-sm border border-border bg-surface-glass-strong p-1.5 shadow-glass backdrop-blur-glass"
          >
            {suggestions.length === 0 ? (
              <p className="px-3 py-2.5 text-xs text-muted">{messages.search.noResultsTitle}</p>
            ) : (
              <>
                {suggestions.map((article, index) => {
                  const loc = localized(article, locale);
                  const categoryLabel = resolveCategoryDisplayName(
                    article.category,
                    locale,
                    activeCategories,
                    messages.categories
                  );
                  const isActive = index === activeIndex;

                  return (
                    <Link
                      key={article.id}
                      id={`${listboxId}-option-${index}`}
                      role="option"
                      aria-selected={isActive}
                      href={`/article/${article.slug}`}
                      onClick={() => setExpanded(false)}
                      className={cn(
                        "block rounded-thumb px-3 py-2 transition-colors motion-reduce:transition-none",
                        isActive
                          ? "bg-brand-blue text-on-brand"
                          : "text-text hover:bg-surface-glass"
                      )}
                    >
                      <span className="line-clamp-1 block font-heading text-sm font-semibold">
                        {loc.title}
                      </span>
                      <span
                        className={cn(
                          "mt-0.5 block text-[11px] font-medium",
                          isActive ? "text-on-brand/85" : "text-muted"
                        )}
                      >
                        {categoryLabel} · {formatReadTime(article.readTimeMinutes, locale)}
                      </span>
                    </Link>
                  );
                })}
                <button
                  id={`${listboxId}-all`}
                  type="button"
                  role="option"
                  aria-selected={activeIndex === suggestions.length}
                  onClick={navigateToSearch}
                  className={cn(
                    "mt-1 flex w-full items-center justify-between rounded-thumb border-t border-border px-3 py-2 text-left text-xs font-semibold transition-colors",
                    activeIndex === suggestions.length
                      ? "bg-brand-blue text-on-brand"
                      : "text-brand-red hover:bg-surface-glass"
                  )}
                >
                  <span>
                    {formatMessage(messages.search.viewAllResults, { query: query.trim() })}
                  </span>
                  <span aria-hidden="true">→</span>
                </button>
              </>
            )}
          </div>
        )}
      </form>
    </div>
  );
}
