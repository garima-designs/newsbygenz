"use client";

import { useEffect, useState } from "react";
import { History, Monitor, Moon, RotateCcw, Smartphone, Sun, X } from "lucide-react";
import { ArticleRichBody } from "@/features/articles/ArticleRichBody";
import { sanitizeArticleHtml } from "@/server/auth/security";
import { cn } from "@/lib/utils";

/* -------------------------------------------------------------------------- */
/* Live Desktop/Mobile x Light/Dark Article Preview Modal                     */
/* -------------------------------------------------------------------------- */

interface LivePreviewModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  excerpt: string;
  bodyHtml: string;
  heroSrc: string;
  heroAlt: string;
  categoryLabel: string;
  authorName: string;
  locale: "en" | "hi";
}

export function LivePreviewModal({
  open,
  onClose,
  title,
  excerpt,
  bodyHtml,
  heroSrc,
  heroAlt,
  categoryLabel,
  authorName,
  locale,
}: LivePreviewModalProps) {
  const [viewport, setViewport] = useState<"desktop" | "mobile">("desktop");
  const [previewTheme, setPreviewTheme] = useState<"light" | "dark">("light");

  if (!open) return null;

  const safeHtml = sanitizeArticleHtml(bodyHtml || "<p></p>");

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Live Article Preview"
      className="fixed inset-0 z-50 flex flex-col bg-black/70 p-3 sm:p-6"
    >
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 rounded-t-2xl border border-border bg-[var(--admin-card)] px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-heading text-sm font-bold text-text">
            Live Preview ({locale.toUpperCase()})
          </span>
          <div className="flex items-center rounded-xl border border-border p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setViewport("desktop")}
              className={cn(
                "inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-semibold",
                viewport === "desktop" ? "bg-brand-blue text-on-brand" : "text-muted"
              )}
            >
              <Monitor className="h-3.5 w-3.5" />
              Desktop
            </button>
            <button
              type="button"
              onClick={() => setViewport("mobile")}
              className={cn(
                "inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-semibold",
                viewport === "mobile" ? "bg-brand-blue text-on-brand" : "text-muted"
              )}
            >
              <Smartphone className="h-3.5 w-3.5" />
              Mobile (375px)
            </button>
          </div>

          <div className="flex items-center rounded-xl border border-border p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setPreviewTheme("light")}
              className={cn(
                "inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-semibold",
                previewTheme === "light" ? "bg-brand-blue text-on-brand" : "text-muted"
              )}
            >
              <Sun className="h-3.5 w-3.5" />
              Light
            </button>
            <button
              type="button"
              onClick={() => setPreviewTheme("dark")}
              className={cn(
                "inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-semibold",
                previewTheme === "dark" ? "bg-brand-blue text-on-brand" : "text-muted"
              )}
            >
              <Moon className="h-3.5 w-3.5" />
              Dark
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1.5 text-muted hover:bg-surface-muted hover:text-text"
          aria-label="Close live preview"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mx-auto w-full max-w-6xl flex-1 overflow-y-auto rounded-b-2xl border-x border-b border-border bg-black/25 p-4">
        <div
          className={cn(
            previewTheme === "dark" ? "dark" : "light",
            "mx-auto rounded-2xl border border-border bg-bg p-5 text-text shadow-2xl transition-all sm:p-8",
            viewport === "mobile" ? "max-w-[375px]" : "max-w-4xl"
          )}
          data-theme={previewTheme}
        >
          <span className="inline-block rounded-full bg-brand-red px-3 py-1 text-[11px] font-bold tracking-wide text-on-brand uppercase">
            {categoryLabel}
          </span>
          <h1
            className={cn(
              "mt-3 font-display text-3xl leading-[1.08] font-bold text-text sm:text-4xl",
              locale === "hi" && "[font-family:var(--font-devanagari),sans-serif]"
            )}
          >
            {title || "Untitled Story Headline"}
          </h1>
          <p className="mt-3 font-heading text-base leading-snug text-muted sm:text-lg">
            {excerpt || "Standfirst summary appears here..."}
          </p>
          <p className="mt-3 border-y border-border py-2.5 text-xs font-semibold text-muted">
            By {authorName} · Preview ({previewTheme}, {viewport})
          </p>

          {heroSrc && (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={heroSrc}
              alt={heroAlt || title}
              className="mt-5 aspect-video w-full rounded-2xl object-cover"
            />
          )}

          <div className="mt-6">
            <ArticleRichBody html={safeHtml} locale={locale} />
          </div>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Revision History Modal                                                     */
/* -------------------------------------------------------------------------- */

interface RevisionRow {
  id: string;
  version?: number | null;
  title: string;
  excerpt: string;
  body: string;
  bodyHi: string;
  status: string;
  savedByName: string;
  summary: string;
  createdAt: string;
}

export interface RestoredRevisionData {
  title: string;
  excerpt: string;
  body: string;
  titleHi?: string;
  excerptHi?: string;
  bodyHi: string;
  translationsHi?: {
    heroHighlight?: string;
    standfirst?: string;
    keyPoints?: string[];
    pullQuote?: string;
    coverAlt?: string;
    coverCaption?: string;
    seoTitle?: string;
    seoDescription?: string;
  };
}

export function RevisionHistoryModal({
  articleId,
  open,
  onClose,
  onRestore,
}: {
  articleId?: string;
  open: boolean;
  onClose: () => void;
  onRestore: (restored: RestoredRevisionData) => void;
}) {
  const [items, setItems] = useState<RevisionRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open || !articleId) return;
    let active = true;
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError("");
      try {
        const res = await fetch(`/api/admin/articles/${articleId}/revisions`);
        const json = (await res.json()) as { items?: RevisionRow[]; error?: string };
        if (!res.ok) throw new Error(json.error || "Failed to load revisions.");
        if (active) setItems(json.items || []);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Failed to load revisions.");
      } finally {
        if (active) setLoading(false);
      }
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [open, articleId]);

  if (!open || !articleId) return null;

  async function handleRestore(revId: string) {
    setRestoringId(revId);
    setError("");
    try {
      const res = await fetch(`/api/admin/articles/${articleId}/revisions`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ revisionId: revId }),
      });
      const json = (await res.json()) as {
        title?: string;
        excerpt?: string;
        body?: string;
        titleHi?: string;
        excerptHi?: string;
        bodyHi?: string;
        translationsHi?: RestoredRevisionData["translationsHi"];
        error?: string;
      };
      if (!res.ok) throw new Error(json.error || "Failed to restore revision.");
      onRestore({
        title: json.title || "",
        excerpt: json.excerpt || "",
        body: json.body || "",
        titleHi: json.titleHi || "",
        excerptHi: json.excerptHi || "",
        bodyHi: json.bodyHi || "",
        translationsHi: json.translationsHi,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to restore revision.");
    } finally {
      setRestoringId(null);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Revision History"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
    >
      <div className="w-full max-w-xl rounded-2xl border border-border bg-[var(--admin-card)] p-5 shadow-2xl">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <h3 className="flex items-center gap-2 font-heading text-base font-bold text-text">
            <History className="h-4 w-4 text-brand-blue" />
            Article Revision History
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close revisions"
            className="rounded-lg p-1 text-muted hover:text-text"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 max-h-80 space-y-2 overflow-y-auto text-xs">
          {loading && <p className="py-6 text-center text-muted">Loading revision snapshots...</p>}
          {error && <p className="font-semibold text-brand-red">{error}</p>}
          {!loading && !error && items.length === 0 && (
            <p className="py-6 text-center text-muted">No revisions saved yet.</p>
          )}
          {items.map((rev) => (
            <div
              key={rev.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface-muted/30 p-3"
            >
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-2 font-bold text-text">
                  {typeof rev.version === "number" && (
                    <span className="rounded-md bg-[var(--admin-status-blue-bg)] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[var(--admin-status-blue-text)]">
                      v{rev.version}
                    </span>
                  )}
                  <span>{rev.summary}</span>
                </p>
                <p className="truncate text-muted">{rev.title}</p>
                <p className="mt-0.5 text-[11px] text-muted">
                  By {rev.savedByName} ·{" "}
                  {rev.createdAt
                    ? new Date(rev.createdAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })
                    : ""}{" "}
                  IST
                </p>
              </div>
              <button
                type="button"
                disabled={restoringId === rev.id}
                onClick={() => void handleRestore(rev.id)}
                className="inline-flex items-center gap-1 rounded-xl border border-border bg-[var(--admin-card)] px-3 py-1.5 font-semibold text-text hover:border-brand-blue hover:text-brand-blue disabled:opacity-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {restoringId === rev.id ? "Restoring..." : "Restore"}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
