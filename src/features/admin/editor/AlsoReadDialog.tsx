"use client";

import { useState } from "react";
import { ArrowRight, Newspaper, X } from "lucide-react";
import { buildLocalizedArticleHref } from "@/lib/editorialLinks";
import { InternalArticlePicker, type InternalArticleItem } from "./InternalArticlePicker";

export interface AlsoReadInsertPayload {
  articleId: string;
  slug: string;
  url: string;
  title: string;
  titleHi: string;
  customTitle: string;
  customLabel: string;
  category: string;
  hasHi: boolean;
}

interface AlsoReadDialogProps {
  excludeArticleId?: string;
  activeLang?: "en" | "hi";
  initialValue?: Partial<AlsoReadInsertPayload>;
  mode?: "insert" | "edit";
  onSave: (payload: AlsoReadInsertPayload) => void;
  onClose: () => void;
}

export function AlsoReadDialog({
  excludeArticleId,
  activeLang = "en",
  initialValue,
  mode = "insert",
  onSave,
  onClose,
}: AlsoReadDialogProps) {
  const [selected, setSelected] = useState<{
    id: string;
    slug: string;
    title: string;
    titleHi: string;
    category: string;
    hasHi: boolean;
  } | null>(
    initialValue?.slug
      ? {
          id: initialValue.articleId || "",
          slug: initialValue.slug,
          title: initialValue.title || "",
          titleHi: initialValue.titleHi || "",
          category: initialValue.category || "",
          hasHi: Boolean(initialValue.hasHi),
        }
      : null
  );
  const [customTitle, setCustomTitle] = useState(initialValue?.customTitle || "");
  const [customLabel, setCustomLabel] = useState(initialValue?.customLabel || "");
  const [error, setError] = useState("");

  function handleSelect(article: InternalArticleItem) {
    setSelected({
      id: article.id,
      slug: article.slug,
      title: article.title,
      titleHi: article.titleHi || "",
      category: article.category,
      hasHi: article.hasHi,
    });
    setError("");
  }

  const effectiveLabel = customLabel.trim() || (activeLang === "hi" ? "यह भी पढ़ें" : "ALSO READ");
  const effectiveHeadline =
    customTitle.trim() ||
    (selected ? (activeLang === "hi" && selected.titleHi ? selected.titleHi : selected.title) : "");

  function handleSubmit() {
    if (!selected?.slug) {
      setError("Please select a published article to feature in the Also Read block.");
      return;
    }
    onSave({
      articleId: selected.id,
      slug: selected.slug,
      url: buildLocalizedArticleHref(selected.slug, activeLang, { hasHi: selected.hasHi }),
      title: selected.title,
      titleHi: selected.titleHi,
      customTitle: customTitle.trim(),
      customLabel: customLabel.trim(),
      category: selected.category,
      hasHi: selected.hasHi,
    });
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={mode === "edit" ? "Edit Also Read Block" : "Insert Also Read Block"}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 sm:p-4"
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.preventDefault();
          onClose();
        }
      }}
    >
      <div className="max-h-[92svh] w-full max-w-lg overflow-y-auto rounded-2xl border border-border bg-[var(--admin-card)] p-4 shadow-2xl sm:p-5">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <h3 className="flex items-center gap-2 font-heading text-sm font-bold text-text">
            <Newspaper className="h-4 w-4 text-brand-red" />
            {mode === "edit" ? "Edit Also Read Block" : "Insert Also Read Block"}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Also Read dialog"
            className="rounded-lg p-1 text-muted hover:text-text"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-3.5 space-y-3 text-xs">
          <InternalArticlePicker
            excludeArticleId={excludeArticleId}
            selectedId={selected?.id}
            activeLang={activeLang}
            onSelect={handleSelect}
            compact
          />

          <div className="grid gap-2.5 sm:grid-cols-2">
            <div>
              <label htmlFor="also-read-label" className="mb-1 block font-semibold text-muted">
                Label Override (optional)
              </label>
              <input
                id="also-read-label"
                type="text"
                value={customLabel}
                onChange={(e) => setCustomLabel(e.target.value)}
                placeholder={activeLang === "hi" ? "यह भी पढ़ें" : "ALSO READ"}
                className="w-full rounded-xl border border-border bg-bg px-3 py-2 text-text focus:border-brand-blue focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="also-read-title" className="mb-1 block font-semibold text-muted">
                Display Headline Override (optional)
              </label>
              <input
                id="also-read-title"
                type="text"
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                placeholder="Uses article headline by default"
                className="w-full rounded-xl border border-border bg-bg px-3 py-2 text-text focus:border-brand-blue focus:outline-none"
              />
            </div>
          </div>

          {selected && (
            <div className="space-y-1">
              <p className="text-[10px] font-bold tracking-wider text-muted uppercase">
                Public Preview
              </p>
              <div className="flex items-start justify-between gap-3 rounded-r-xl border border-l-[3px] border-border border-l-brand-red bg-surface px-4 py-3">
                <div className="min-w-0">
                  <p className="text-[10px] font-extrabold tracking-[0.12em] text-brand-red uppercase">
                    {effectiveLabel}
                  </p>
                  <p className="mt-1 font-heading text-sm leading-snug font-bold text-text">
                    {effectiveHeadline || selected.slug}
                  </p>
                </div>
                <ArrowRight className="mt-4 h-4 w-4 shrink-0 text-brand-red" />
              </div>
            </div>
          )}

          {error && (
            <p className="rounded-xl border border-brand-red/30 bg-brand-red/10 px-3 py-2 text-[11px] font-semibold text-brand-red">
              {error}
            </p>
          )}
        </div>

        <div className="mt-4 flex justify-end gap-2 border-t border-border pt-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-border px-3.5 py-1.5 text-xs font-semibold text-text hover:bg-surface-muted"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            className="rounded-xl bg-brand-red px-4 py-1.5 text-xs font-bold text-on-brand hover:opacity-95"
          >
            {mode === "edit" ? "Update Block" : "Insert Also Read"}
          </button>
        </div>
      </div>
    </div>
  );
}
