"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, FileText, Loader2, Search } from "lucide-react";
import { cn } from "@/lib/utils";

export interface InternalArticleItem {
  id: string;
  slug: string;
  title: string;
  titleHi?: string;
  hasEn: boolean;
  hasHi: boolean;
  category: string;
  publishedAt: string | null;
  thumbnailSrc?: string;
}

interface InternalArticlePickerProps {
  excludeArticleId?: string;
  selectedId?: string;
  activeLang?: "en" | "hi";
  onSelect: (article: InternalArticleItem) => void;
  compact?: boolean;
}

function formatShortDate(iso: string | null): string {
  if (!iso) return "";
  try {
    return new Intl.DateTimeFormat("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(new Date(iso));
  } catch {
    return "";
  }
}

export function InternalArticlePicker({
  excludeArticleId,
  selectedId,
  activeLang = "en",
  onSelect,
  compact = false,
}: InternalArticlePickerProps) {
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [items, setItems] = useState<InternalArticleItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      setError("");
      try {
        const params = new URLSearchParams({
          q: query.trim(),
          page: String(page),
          limit: compact ? "6" : "8",
        });
        if (excludeArticleId) params.set("excludeId", excludeArticleId);
        const res = await fetch(`/api/admin/articles/link-search?${params.toString()}`, {
          signal: controller.signal,
          cache: "no-store",
        });
        if (!res.ok) {
          setError("Could not search published articles.");
          setItems([]);
          return;
        }
        const data = (await res.json()) as {
          items?: InternalArticleItem[];
          total?: number;
          totalPages?: number;
        };
        setItems(Array.isArray(data.items) ? data.items : []);
        setTotal(typeof data.total === "number" ? data.total : 0);
        setTotalPages(typeof data.totalPages === "number" ? data.totalPages : 1);
      } catch (err) {
        if ((err as { name?: string })?.name !== "AbortError") {
          setError("Network error while searching articles.");
        }
      } finally {
        setLoading(false);
      }
    }, 220);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, page, excludeArticleId, compact]);

  return (
    <div className="space-y-2.5">
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
        <input
          type="search"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setPage(1);
          }}
          placeholder="Search published headline, slug, URL, or category..."
          className="w-full rounded-xl border border-border bg-bg py-2 pr-3 pl-8 text-xs text-text focus:border-brand-blue focus:outline-none"
        />
      </div>

      <div
        className={cn(
          "overflow-y-auto rounded-xl border border-border bg-bg/50",
          compact ? "max-h-56" : "max-h-64"
        )}
      >
        {loading && items.length === 0 ? (
          <div className="flex items-center justify-center gap-2 py-8 text-xs text-muted">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            <span>Searching published stories...</span>
          </div>
        ) : error ? (
          <p className="py-6 text-center text-xs text-brand-red">{error}</p>
        ) : items.length === 0 ? (
          <p className="py-6 text-center text-xs text-muted">
            No matching published articles found.
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {items.map((item) => {
              const displayTitle =
                activeLang === "hi" && item.titleHi?.trim() ? item.titleHi : item.title;
              const isSelected = Boolean(selectedId && selectedId === item.id);
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => onSelect(item)}
                    className={cn(
                      "flex w-full items-center gap-2.5 px-3 py-2 text-left transition-colors hover:bg-surface-muted/60",
                      isSelected && "bg-brand-blue/10 ring-1 ring-brand-blue/40 ring-inset"
                    )}
                  >
                    {item.thumbnailSrc ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={item.thumbnailSrc}
                        alt=""
                        width={52}
                        height={36}
                        loading="lazy"
                        className="h-9 w-13 shrink-0 rounded-md border border-border object-cover"
                      />
                    ) : (
                      <div className="flex h-9 w-13 shrink-0 items-center justify-center rounded-md border border-border bg-surface text-muted">
                        <FileText className="h-4 w-4" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-1 text-xs font-semibold text-text">{displayTitle}</p>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px] text-muted">
                        <span className="rounded bg-surface-muted px-1.5 py-0.5 font-semibold text-brand-red uppercase">
                          {item.category}
                        </span>
                        {item.publishedAt && <span>{formatShortDate(item.publishedAt)}</span>}
                        {item.hasEn && (
                          <span className="rounded border border-border px-1 font-semibold">
                            EN
                          </span>
                        )}
                        {item.hasHi && (
                          <span className="rounded border border-border px-1 font-semibold">
                            HI
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="flex items-center justify-between text-[11px] text-muted">
        <span>
          {total} published {total === 1 ? "article" : "articles"}
        </span>
        {totalPages > 1 && (
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              aria-label="Previous page"
              className="rounded-lg border border-border p-1 text-text hover:bg-surface-muted disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <span className="px-1.5 font-semibold text-text">
              {page} / {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              aria-label="Next page"
              className="rounded-lg border border-border p-1 text-text hover:bg-surface-muted disabled:opacity-40"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
