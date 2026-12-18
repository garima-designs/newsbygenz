"use client";

import { useState } from "react";
import { ExternalLink, Link2, Trash2, X } from "lucide-react";
import {
  buildLocalizedArticleHref,
  buildSafeLinkRel,
  sanitizeLinkHref,
} from "@/lib/editorialLinks";
import { cn } from "@/lib/utils";
import { InternalArticlePicker, type InternalArticleItem } from "./InternalArticlePicker";

export interface LinkDialogApplyPayload {
  href: string;
  text: string;
  isInternal: boolean;
  articleId?: string;
  slug?: string;
  target: "_blank" | null;
  rel: string | null;
}

interface LinkDialogProps {
  initialText: string;
  initialHref: string;
  initialIsInternal: boolean;
  initialArticleId?: string;
  initialSlug?: string;
  initialOpenNewTab: boolean;
  initialNofollow: boolean;
  initialSponsored: boolean;
  initialUgc: boolean;
  isEditingExisting: boolean;
  excludeArticleId?: string;
  activeLang?: "en" | "hi";
  onApply: (payload: LinkDialogApplyPayload) => void;
  onRemove: () => void;
  onClose: () => void;
}

export function LinkDialog({
  initialText,
  initialHref,
  initialIsInternal,
  initialArticleId,
  initialSlug,
  initialOpenNewTab,
  initialNofollow,
  initialSponsored,
  initialUgc,
  isEditingExisting,
  excludeArticleId,
  activeLang = "en",
  onApply,
  onRemove,
  onClose,
}: LinkDialogProps) {
  const [tab, setTab] = useState<"internal" | "external">(
    initialIsInternal ? "internal" : "external"
  );
  const [displayText, setDisplayText] = useState(initialText);
  const [externalUrl, setExternalUrl] = useState(
    !initialIsInternal && initialHref ? initialHref : "https://"
  );
  const [selectedArticle, setSelectedArticle] = useState<{
    id?: string;
    slug: string;
    title: string;
    hasHi?: boolean;
  } | null>(
    initialIsInternal && (initialSlug || initialArticleId)
      ? {
          id: initialArticleId,
          slug: initialSlug || "",
          title: initialText || initialSlug || "",
        }
      : null
  );
  const [openNewTab, setOpenNewTab] = useState(initialIsInternal ? false : initialOpenNewTab);
  const [nofollow, setNofollow] = useState(initialNofollow);
  const [sponsored, setSponsored] = useState(initialSponsored);
  const [ugc, setUgc] = useState(initialUgc);
  const [error, setError] = useState("");

  function handleSelectInternalArticle(article: InternalArticleItem) {
    setSelectedArticle({
      id: article.id,
      slug: article.slug,
      title: activeLang === "hi" && article.titleHi ? article.titleHi : article.title,
      hasHi: article.hasHi,
    });
    if (!displayText.trim()) {
      setDisplayText(activeLang === "hi" && article.titleHi ? article.titleHi : article.title);
    }
    setOpenNewTab(false);
    setError("");
  }

  function handleApply() {
    setError("");
    if (tab === "internal") {
      if (!selectedArticle?.slug) {
        setError("Select a published article from the list.");
        return;
      }
      const href = buildLocalizedArticleHref(selectedArticle.slug, activeLang, {
        hasHi: selectedArticle.hasHi,
      });
      const rel = buildSafeLinkRel({
        isInternal: true,
        openInNewTab: openNewTab,
        nofollow: false,
        sponsored: false,
        ugc: false,
      });
      onApply({
        href,
        text: displayText.trim() || selectedArticle.title,
        isInternal: true,
        articleId: selectedArticle.id,
        slug: selectedArticle.slug,
        target: openNewTab ? "_blank" : null,
        rel,
      });
      return;
    }

    const cleanHref = sanitizeLinkHref(externalUrl);
    if (!cleanHref) {
      setError("Enter a valid http://, https://, or mailto: URL. Executable URLs are blocked.");
      return;
    }
    const rel = buildSafeLinkRel({
      isInternal: false,
      openInNewTab: openNewTab,
      nofollow,
      sponsored,
      ugc,
    });
    onApply({
      href: cleanHref,
      text: displayText.trim() || cleanHref,
      isInternal: false,
      target: openNewTab ? "_blank" : null,
      rel,
    });
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Insert or Edit Link"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 sm:p-4"
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.preventDefault();
          onClose();
        }
      }}
    >
      <div className="max-h-[90svh] w-full max-w-lg overflow-y-auto rounded-2xl border border-border bg-[var(--admin-card)] p-4 shadow-2xl sm:p-5">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <h3 className="flex items-center gap-2 font-heading text-sm font-bold text-text">
            <Link2 className="h-4 w-4 text-brand-blue" />
            {isEditingExisting ? "Edit Link" : "Insert Link"}
            <span className="rounded bg-surface-muted px-1.5 py-0.5 text-[10px] font-semibold text-muted">
              Ctrl/⌘+K
            </span>
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close link dialog"
            className="rounded-lg p-1 text-muted hover:text-text"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-3.5 space-y-3 text-xs">
          <div>
            <label htmlFor="kbg-link-text" className="mb-1 block font-semibold text-muted">
              Display Text
            </label>
            <input
              id="kbg-link-text"
              type="text"
              value={displayText}
              onChange={(e) => setDisplayText(e.target.value)}
              placeholder="Selected text or link label"
              className="w-full rounded-xl border border-border bg-bg px-3 py-2 text-text focus:border-brand-blue focus:outline-none"
            />
          </div>

          <div
            role="tablist"
            aria-label="Link destination type"
            className="grid grid-cols-2 gap-1 rounded-xl border border-border bg-bg p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === "internal"}
              onClick={() => {
                setTab("internal");
                setOpenNewTab(false);
                setError("");
              }}
              className={cn(
                "rounded-lg py-1.5 text-xs font-bold transition-colors",
                tab === "internal" ? "bg-brand-blue text-on-brand" : "text-muted hover:text-text"
              )}
            >
              Internal Article
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "external"}
              onClick={() => {
                setTab("external");
                if (!isEditingExisting) setOpenNewTab(true);
                setError("");
              }}
              className={cn(
                "inline-flex items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-bold transition-colors",
                tab === "external" ? "bg-brand-blue text-on-brand" : "text-muted hover:text-text"
              )}
            >
              <ExternalLink className="h-3 w-3" />
              External URL
            </button>
          </div>

          {tab === "internal" ? (
            <div className="space-y-2.5">
              <InternalArticlePicker
                excludeArticleId={excludeArticleId}
                selectedId={selectedArticle?.id}
                activeLang={activeLang}
                onSelect={handleSelectInternalArticle}
                compact
              />
              {selectedArticle?.slug && (
                <div className="rounded-xl border border-brand-blue/30 bg-brand-blue/5 px-3 py-2 text-[11px]">
                  <p className="font-semibold text-text">
                    Selected: {selectedArticle.title || selectedArticle.slug}
                  </p>
                  <p className="mt-0.5 font-mono text-muted">
                    {buildLocalizedArticleHref(selectedArticle.slug, activeLang, {
                      hasHi: selectedArticle.hasHi,
                    })}
                  </p>
                </div>
              )}
              <label className="flex items-center gap-2 text-text">
                <input
                  type="checkbox"
                  checked={openNewTab}
                  onChange={(e) => setOpenNewTab(e.target.checked)}
                />
                Open in new tab (internal links usually open in same tab)
              </label>
            </div>
          ) : (
            <div className="space-y-2.5">
              <div>
                <label htmlFor="kbg-external-url" className="mb-1 block font-semibold text-muted">
                  Destination URL
                </label>
                <input
                  id="kbg-external-url"
                  type="url"
                  value={externalUrl}
                  onChange={(e) => {
                    setExternalUrl(e.target.value);
                    setError("");
                  }}
                  placeholder="https://example.com/report"
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleApply();
                    }
                  }}
                  className="w-full rounded-xl border border-border bg-bg px-3 py-2 text-text focus:border-brand-blue focus:outline-none"
                />
              </div>
              <label className="flex items-center gap-2 text-text">
                <input
                  type="checkbox"
                  checked={openNewTab}
                  onChange={(e) => setOpenNewTab(e.target.checked)}
                />
                Open in new tab (adds <code>noopener noreferrer</code>)
              </label>
              <div className="rounded-xl border border-border bg-bg/60 p-2.5">
                <p className="mb-1.5 text-[10px] font-bold tracking-wider text-muted uppercase">
                  Editorial Rel Attributes (Optional)
                </p>
                <div className="flex flex-wrap gap-3">
                  <label className="flex items-center gap-1.5 text-text">
                    <input
                      type="checkbox"
                      checked={nofollow}
                      onChange={(e) => setNofollow(e.target.checked)}
                    />
                    <code>nofollow</code>
                  </label>
                  <label className="flex items-center gap-1.5 text-text">
                    <input
                      type="checkbox"
                      checked={sponsored}
                      onChange={(e) => setSponsored(e.target.checked)}
                    />
                    <code>sponsored</code>
                  </label>
                  <label className="flex items-center gap-1.5 text-text">
                    <input
                      type="checkbox"
                      checked={ugc}
                      onChange={(e) => setUgc(e.target.checked)}
                    />
                    <code>ugc</code>
                  </label>
                </div>
              </div>
            </div>
          )}

          {error && (
            <p className="rounded-xl border border-brand-red/30 bg-brand-red/10 px-3 py-2 text-[11px] font-semibold text-brand-red">
              {error}
            </p>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
          {isEditingExisting ? (
            <button
              type="button"
              onClick={onRemove}
              className="inline-flex items-center gap-1 rounded-xl border border-brand-red/30 px-3 py-1.5 text-xs font-semibold text-brand-red hover:bg-brand-red/10"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Remove Link
            </button>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-border px-3.5 py-1.5 text-xs font-semibold text-text hover:bg-surface-muted"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleApply}
              className="rounded-xl bg-brand-blue px-4 py-1.5 text-xs font-bold text-on-brand hover:opacity-95"
            >
              Apply Link
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
