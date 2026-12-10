"use client";

import { useEffect, useRef, useState } from "react";
import {
  ExternalLink,
  History,
  Laptop,
  Monitor,
  Moon,
  RotateCcw,
  Smartphone,
  Sun,
  Tablet,
  X,
} from "lucide-react";
import type { ThemePreference } from "@/components/providers/ThemeProvider";
import { sanitizeArticleHtml } from "@/server/auth/security";
import { cn } from "@/lib/utils";

/* -------------------------------------------------------------------------- */
/* Live Desktop/Tablet/Mobile x Light/Dark/System x EN/HI Article Preview     */
/* -------------------------------------------------------------------------- */

export interface LivePreviewDraftSnapshot {
  id?: string;
  slug: string;
  title: string;
  titleHi?: string;
  titleHighlight?: string;
  excerpt: string;
  excerptHi?: string;
  body: string;
  bodyHi?: string;
  keyPoints: string[];
  pullQuote?: string;
  pullQuoteHi?: string;
  translationsHi?: {
    heroHighlight?: string;
    keyPoints?: string[];
    coverAlt?: string;
    coverCaption?: string;
    seoTitle?: string;
    seoDescription?: string;
  };
  language?: "en" | "hi";
  displayMode?: "toggle" | "stacked";
  category: string;
  tag: string;
  tags: string[];
  authorId: string;
  heroImage: {
    src: string;
    alt: string;
    caption: string;
    credit: string;
    focalPoint: { x: number; y: number };
  };
  status: string;
  readTimeMinutes?: number | "";
}

interface LivePreviewModalProps {
  open: boolean;
  onClose: () => void;
  draft: LivePreviewDraftSnapshot;
  initialLocale: "en" | "hi";
}

export function LivePreviewModal({ open, onClose, draft, initialLocale }: LivePreviewModalProps) {
  const [viewport, setViewport] = useState<"desktop" | "tablet" | "mobile">("desktop");
  const [previewTheme, setPreviewTheme] = useState<ThemePreference>("light");
  const [previewLang, setPreviewLang] = useState<"en" | "hi">(initialLocale);
  const [mountLocale] = useState<"en" | "hi">(initialLocale);
  const [previewToken, setPreviewToken] = useState<string | null>(null);
  const [loadingToken, setLoadingToken] = useState(true);
  const [tokenError, setTokenError] = useState("");
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const sanitizedPayload = JSON.stringify({
    ...draft,
    body: sanitizeArticleHtml(draft.body || "<p></p>"),
    bodyHi: draft.bodyHi ? sanitizeArticleHtml(draft.bodyHi) : "",
  });

  useEffect(() => {
    if (!open) return;
    let active = true;
    Promise.resolve()
      .then(() => {
        if (!active) return null;
        setLoadingToken(true);
        setTokenError("");
        return fetch("/api/admin/preview", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: sanitizedPayload,
        });
      })
      .then(async (res) => {
        if (!res) return;
        const json = (await res.json().catch(() => ({}))) as { token?: string; error?: string };
        if (!res.ok || !json.token) {
          throw new Error(json.error || "Could not create preview snapshot.");
        }
        if (active) setPreviewToken(json.token);
      })
      .catch((err) => {
        if (active)
          setTokenError(err instanceof Error ? err.message : "Failed to initialize preview.");
      })
      .finally(() => {
        if (active) setLoadingToken(false);
      });

    return () => {
      active = false;
    };
  }, [open, sanitizedPayload]);

  useEffect(() => {
    if (!open || !iframeRef.current?.contentWindow) return;
    iframeRef.current.contentWindow.postMessage(
      {
        type: "KBG_PREVIEW_CONTROL",
        theme: previewTheme,
        lang: previewLang,
      },
      window.location.origin
    );
  }, [open, previewTheme, previewLang]);

  if (!open) return null;

  // Keep iframe src stable per snapshot token so theme/language toggles apply instantaneously via postMessage
  const iframeSrc = previewToken
    ? `/admin/preview?token=${encodeURIComponent(previewToken)}&theme=light&lang=${mountLocale}`
    : "";
  const openTabHref = previewToken
    ? `/admin/preview?token=${encodeURIComponent(previewToken)}&theme=${previewTheme}&lang=${previewLang}`
    : "";

  const frameWidthClass =
    viewport === "mobile"
      ? "w-[390px] max-w-full"
      : viewport === "tablet"
        ? "w-[768px] max-w-full"
        : "w-full max-w-6xl";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Live Article Preview"
      className="fixed inset-0 z-50 flex flex-col bg-black/75 p-2 sm:p-5"
    >
      <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-2.5 rounded-t-2xl border border-border bg-[var(--admin-card)] px-4 py-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="font-heading text-sm font-bold text-text">Live Preview</span>

          {/* Device Frame Switch */}
          <div
            role="group"
            aria-label="Preview device width"
            className="flex items-center rounded-xl border border-border bg-[var(--admin-card-subtle)] p-0.5 text-xs"
          >
            <button
              type="button"
              onClick={() => setViewport("desktop")}
              aria-pressed={viewport === "desktop"}
              className={cn(
                "inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-semibold transition-colors",
                viewport === "desktop"
                  ? "bg-brand-blue text-on-brand"
                  : "text-muted hover:text-text"
              )}
            >
              <Monitor className="h-3.5 w-3.5" />
              Desktop
            </button>
            <button
              type="button"
              onClick={() => setViewport("tablet")}
              aria-pressed={viewport === "tablet"}
              className={cn(
                "inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-semibold transition-colors",
                viewport === "tablet" ? "bg-brand-blue text-on-brand" : "text-muted hover:text-text"
              )}
            >
              <Tablet className="h-3.5 w-3.5" />
              Tablet
            </button>
            <button
              type="button"
              onClick={() => setViewport("mobile")}
              aria-pressed={viewport === "mobile"}
              className={cn(
                "inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-semibold transition-colors",
                viewport === "mobile" ? "bg-brand-blue text-on-brand" : "text-muted hover:text-text"
              )}
            >
              <Smartphone className="h-3.5 w-3.5" />
              Mobile
            </button>
          </div>

          {/* In-Preview Language Switch (EN | हि) */}
          <div
            role="group"
            aria-label="Preview language switch"
            data-testid="preview-lang-switch"
            className="relative grid grid-cols-2 items-center rounded-xl border border-border bg-[var(--admin-card-subtle)] p-0.5 text-xs"
          >
            <span
              aria-hidden="true"
              className={cn(
                "pointer-events-none absolute top-0.5 bottom-0.5 left-0.5 w-[calc(50%-2px)] rounded-lg bg-brand-blue transition-transform duration-200 ease-[var(--ease-out)] motion-reduce:transition-none",
                previewLang === "hi" ? "translate-x-full" : "translate-x-0"
              )}
            />
            <button
              type="button"
              onClick={() => setPreviewLang("en")}
              aria-pressed={previewLang === "en"}
              className={cn(
                "relative z-10 rounded-lg px-2.5 py-1 font-bold transition-colors",
                previewLang === "en" ? "text-on-brand" : "text-muted hover:text-text"
              )}
            >
              EN
            </button>
            <button
              type="button"
              lang="hi"
              onClick={() => setPreviewLang("hi")}
              aria-pressed={previewLang === "hi"}
              className={cn(
                "relative z-10 rounded-lg px-2.5 py-1 font-bold transition-colors",
                previewLang === "hi" ? "text-on-brand" : "text-muted hover:text-text"
              )}
            >
              हि
            </button>
          </div>

          {/* Preview Theme Toggle (Light | Dark | System) */}
          <div
            role="group"
            aria-label="Preview theme switch"
            data-testid="preview-theme-switch"
            className="flex items-center rounded-xl border border-border bg-[var(--admin-card-subtle)] p-0.5 text-xs"
          >
            <button
              type="button"
              onClick={() => setPreviewTheme("light")}
              aria-pressed={previewTheme === "light"}
              className={cn(
                "inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-semibold transition-colors",
                previewTheme === "light"
                  ? "bg-brand-blue text-on-brand"
                  : "text-muted hover:text-text"
              )}
            >
              <Sun className="h-3.5 w-3.5" />
              Light
            </button>
            <button
              type="button"
              onClick={() => setPreviewTheme("dark")}
              aria-pressed={previewTheme === "dark"}
              className={cn(
                "inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-semibold transition-colors",
                previewTheme === "dark"
                  ? "bg-brand-blue text-on-brand"
                  : "text-muted hover:text-text"
              )}
            >
              <Moon className="h-3.5 w-3.5" />
              Dark
            </button>
            <button
              type="button"
              onClick={() => setPreviewTheme("system")}
              aria-pressed={previewTheme === "system"}
              className={cn(
                "inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-semibold transition-colors",
                previewTheme === "system"
                  ? "bg-brand-blue text-on-brand"
                  : "text-muted hover:text-text"
              )}
            >
              <Laptop className="h-3.5 w-3.5" />
              System
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {openTabHref && (
            <a
              href={openTabHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1 text-xs font-semibold text-text hover:border-brand-blue"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>Open Tab</span>
            </a>
          )}
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-muted hover:bg-surface-muted hover:text-text"
            aria-label="Close live preview"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="mx-auto flex w-full max-w-7xl flex-1 justify-center overflow-hidden rounded-b-2xl border-x border-b border-border bg-black/30 p-3 sm:p-4">
        <div
          data-testid="preview-device-frame"
          className={cn(
            "h-full overflow-hidden rounded-2xl border border-border bg-bg shadow-2xl transition-[width] duration-300 ease-[var(--ease-out)] motion-reduce:transition-none",
            frameWidthClass
          )}
        >
          {loadingToken ? (
            <div className="flex h-full flex-col items-center justify-center gap-3 p-8 text-sm text-muted">
              <div className="skeleton-shimmer h-8 w-48 rounded-pill bg-surface" />
              <div className="skeleton-shimmer h-64 w-full max-w-2xl rounded-card bg-surface" />
              <span>Preparing isolated public preview...</span>
            </div>
          ) : tokenError ? (
            <div className="flex h-full items-center justify-center p-8 text-center text-sm font-semibold text-brand-red">
              {tokenError}
            </div>
          ) : iframeSrc ? (
            <iframe
              ref={iframeRef}
              title="Article Live Preview"
              src={iframeSrc}
              onLoad={() => {
                iframeRef.current?.contentWindow?.postMessage(
                  { type: "KBG_PREVIEW_CONTROL", theme: previewTheme, lang: previewLang },
                  window.location.origin
                );
              }}
              className="h-full w-full border-0 bg-bg"
            />
          ) : null}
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
