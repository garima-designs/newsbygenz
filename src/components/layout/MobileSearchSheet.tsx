"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent, type RefObject } from "react";
import { useSiteSettings } from "@/components/providers/SiteSettingsContext";
import { IconButton } from "@/components/ui/IconButton";
import { useLocale, useMessages } from "@/i18n/context";
import { localized } from "@/i18n/localized";
import { formatMessage } from "@/i18n/messages";
import { resolveCategoryDisplayName } from "@/lib/categories.config";
import { formatReadTime } from "@/lib/formatters";
import type { Article } from "@/types";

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
  const [results, setResults] = useState<Article[]>([]);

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

  useEffect(() => {
    const trimmed = query.trim();
    if (!open || !trimmed) {
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/search?q=${encodeURIComponent(trimmed)}&locale=${locale}&limit=8`,
          { signal: controller.signal }
        );
        if (!res.ok) return;
        const payload = (await res.json()) as { articles?: Article[] };
        if (!controller.signal.aborted) {
          setResults(Array.isArray(payload.articles) ? payload.articles : []);
        }
      } catch {
        // Ignore abort
      }
    }, 200);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [open, locale, query]);

  if (!open) return null;

  const trimmed = query.trim();

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!trimmed) return;
    onClose();
    router.push(`/search?q=${encodeURIComponent(trimmed)}`);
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
            onChange={(event) => {
              const nextValue = event.target.value;
              setQuery(nextValue);
              if (!nextValue.trim()) {
                setResults([]);
              }
            }}
            placeholder={messages.header.searchPlaceholder}
            className="h-11 w-full rounded-pill border border-border bg-surface-glass pr-9 pl-10 text-sm text-text placeholder:text-muted focus:border-border-strong focus:bg-surface-glass-strong focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setResults([]);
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
          <p className="text-body px-1 text-muted">{messages.search.emptyQueryHint}</p>
        ) : results.length === 0 ? (
          <div className="rounded-card-sm border border-border bg-surface p-5">
            <p className="font-heading text-base font-bold text-text">
              {messages.search.noResultsTitle}
            </p>
            <p className="text-body mt-1 text-muted">{messages.search.noResultsHint}</p>
          </div>
        ) : (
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
                  onClick={onClose}
                  className="block rounded-card-sm border border-border bg-surface-glass p-3.5 transition-colors hover:border-border-strong hover:bg-surface-glass-strong"
                >
                  <span className="font-heading text-base leading-snug font-bold text-text">
                    {loc.title}
                  </span>
                  <span className="text-meta mt-1.5 block text-muted">
                    {categoryLabel} · {formatReadTime(article.readTimeMinutes, locale)}
                  </span>
                </Link>
              );
            })}

            <button
              type="button"
              onClick={() => {
                onClose();
                router.push(`/search?q=${encodeURIComponent(trimmed)}`);
              }}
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
