"use client";

import { useEffect, useMemo, useState } from "react";
import { ChevronDown, Link2, Loader2, Newspaper, Sparkles } from "lucide-react";
import {
  buildLocalizedArticleHref,
  extractEmbeddedArticleRefsFromHtml,
} from "@/lib/editorialLinks";
import { cn } from "@/lib/utils";
import type { AlsoReadInsertPayload } from "./AlsoReadDialog";
import type { InternalArticleItem } from "./InternalArticlePicker";

interface InternalLinksPanelProps {
  currentArticleId?: string;
  category: string;
  tags: string[];
  bodyHtml: string;
  activeLang: "en" | "hi";
  onInsertLink: (payload: {
    articleId: string;
    slug: string;
    title: string;
    hasHi?: boolean;
  }) => void;
  onInsertAlsoRead: (payload: AlsoReadInsertPayload) => void;
}

function formatShortDate(iso: string | null): string {
  if (!iso) return "";
  try {
    return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short" }).format(
      new Date(iso)
    );
  } catch {
    return "";
  }
}

export function InternalLinksPanel({
  currentArticleId,
  category,
  tags,
  bodyHtml,
  activeLang,
  onInsertLink,
  onInsertAlsoRead,
}: InternalLinksPanelProps) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<InternalArticleItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [fetchedOnce, setFetchedOnce] = useState(false);

  const refs = useMemo(() => extractEmbeddedArticleRefsFromHtml(bodyHtml), [bodyHtml]);
  const excludeKey = useMemo(
    () => [currentArticleId || "", ...refs.articleIds, ...refs.articleSlugs].sort().join("|"),
    [currentArticleId, refs.articleIds, refs.articleSlugs]
  );
  const tagsKey = useMemo(() => tags.slice(0, 8).join(","), [tags]);

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams({
          suggest: "1",
          limit: "6",
        });
        if (currentArticleId) params.set("excludeId", currentArticleId);
        if (category) params.set("category", category);
        if (tagsKey) params.set("tags", tagsKey);
        if (refs.articleIds.length > 0) params.set("excludeIds", refs.articleIds.join(","));
        if (refs.articleSlugs.length > 0) params.set("excludeSlugs", refs.articleSlugs.join(","));

        const res = await fetch(`/api/admin/articles/link-search?${params.toString()}`, {
          signal: controller.signal,
          cache: "no-store",
        });
        if (!res.ok) return;
        const data = (await res.json()) as { items?: InternalArticleItem[] };
        setItems(Array.isArray(data.items) ? data.items : []);
        setFetchedOnce(true);
      } catch (err) {
        if ((err as { name?: string })?.name !== "AbortError") {
          setFetchedOnce(true);
        }
      } finally {
        setLoading(false);
      }
    }, 250);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, category, tagsKey, excludeKey]);

  return (
    <div className="rounded-2xl border border-border bg-[var(--admin-card)] p-4 shadow-card">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between text-xs font-semibold text-text hover:text-brand-blue"
      >
        <span className="inline-flex items-center gap-1.5">
          <Sparkles className="h-3.5 w-3.5 text-brand-red" />
          <span>Internal Link Suggestions</span>
          <span className="rounded-pill bg-surface-muted px-2 py-0.5 text-[10px] font-bold text-muted">
            {refs.internalLinkCount + refs.alsoReadCount} added
          </span>
        </span>
        <ChevronDown
          className={cn(
            "h-4 w-4 text-muted transition-transform duration-150",
            open && "rotate-180"
          )}
        />
      </button>

      {open && (
        <div className="mt-3 space-y-2.5 border-t border-border pt-3 text-xs">
          <p className="text-[11px] text-muted">
            Optional relevant published stories based on category &amp; tags. Links are never
            inserted automatically.
          </p>

          {loading && !fetchedOnce ? (
            <div className="flex items-center justify-center gap-1.5 py-4 text-muted">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>Finding related stories...</span>
            </div>
          ) : items.length === 0 ? (
            <p className="py-3 text-center text-[11px] text-muted">
              No additional unlinked published stories match this category/tags yet.
            </p>
          ) : (
            <ul className="space-y-2">
              {items.map((item) => {
                const displayTitle =
                  activeLang === "hi" && item.titleHi?.trim() ? item.titleHi : item.title;
                return (
                  <li
                    key={item.id}
                    className="rounded-xl border border-border bg-[var(--admin-card-subtle)] p-2.5"
                  >
                    <p className="line-clamp-2 text-[11px] leading-snug font-semibold text-text">
                      {displayTitle}
                    </p>
                    <div className="mt-1 flex items-center gap-1.5 text-[10px] text-muted">
                      <span className="font-semibold text-brand-red uppercase">
                        {item.category}
                      </span>
                      {item.publishedAt && <span>· {formatShortDate(item.publishedAt)}</span>}
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          onInsertLink({
                            articleId: item.id,
                            slug: item.slug,
                            title: displayTitle,
                            hasHi: item.hasHi,
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-border bg-bg px-2 py-1 text-[10px] font-semibold text-brand-blue hover:border-brand-blue"
                      >
                        <Link2 className="h-3 w-3" />
                        Insert Link
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onInsertAlsoRead({
                            articleId: item.id,
                            slug: item.slug,
                            url: buildLocalizedArticleHref(item.slug, activeLang, {
                              hasHi: item.hasHi,
                            }),
                            title: item.title,
                            titleHi: item.titleHi || "",
                            customTitle: "",
                            customLabel: "",
                            category: item.category,
                            hasHi: item.hasHi,
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-border bg-bg px-2 py-1 text-[10px] font-semibold text-brand-red hover:border-brand-red"
                      >
                        <Newspaper className="h-3 w-3" />
                        Insert Also Read
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
