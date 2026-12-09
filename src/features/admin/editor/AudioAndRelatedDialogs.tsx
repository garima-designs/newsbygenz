"use client";

import { useEffect, useState } from "react";
import { BookOpen, Search, Volume2, X } from "lucide-react";

/* -------------------------------------------------------------------------- */
/* Audio Block Dialog                                                         */
/* -------------------------------------------------------------------------- */

export function AudioDialog({
  onClose,
  onInsert,
}: {
  onClose: () => void;
  onInsert: (payload: { url: string; title: string; caption: string }) => void;
}) {
  const [url, setUrl] = useState("");
  const [title, setTitle] = useState("Audio Briefing");
  const [caption, setCaption] = useState("");
  const valid = /^https?:\/\//i.test(url.trim()) || url.trim().startsWith("/");

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Insert Audio Block"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
    >
      <div className="w-full max-w-md rounded-2xl border border-border bg-[var(--admin-card)] p-5 shadow-2xl">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <h3 className="flex items-center gap-2 font-heading text-base font-bold text-text">
            <Volume2 className="h-4 w-4 text-brand-red" />
            Insert Audio Clip / Podcast
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-muted hover:text-text"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-3 text-xs">
          <div>
            <label className="mb-1 block font-semibold text-muted">
              Audio File URL (.mp3 / .ogg / .m4a)
            </label>
            <input
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://cdn.example.com/interview.mp3"
              className="w-full rounded-xl border border-border bg-bg px-3 py-2 text-text"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-muted">Audio Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-xl border border-border bg-bg px-3 py-2 text-text"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-muted">Credit / Note</label>
            <input
              type="text"
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Optional caption"
              className="w-full rounded-xl border border-border bg-bg px-3 py-2 text-text"
            />
          </div>
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-border px-4 py-2 text-xs font-semibold text-text"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!valid}
            onClick={() =>
              onInsert({ url: url.trim(), title: title.trim() || "Audio", caption: caption.trim() })
            }
            className="rounded-xl bg-brand-blue px-4 py-2 text-xs font-bold text-on-brand disabled:opacity-45"
          >
            Insert Audio
          </button>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Related Article Picker Dialog (searches /api/admin/articles)               */
/* -------------------------------------------------------------------------- */

interface PickerArticleRow {
  id: string;
  slug: string;
  title: string;
  categoryLabel?: string;
  category: string;
  thumbnailSrc?: string;
}

export function RelatedArticleDialog({
  onClose,
  onInsert,
}: {
  onClose: () => void;
  onInsert: (item: { slug: string; title: string; category: string; image: string }) => void;
}) {
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<PickerArticleRow[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(
          `/api/admin/articles?limit=12&search=${encodeURIComponent(query.trim())}`
        );
        const json = (await res.json()) as { items?: PickerArticleRow[] };
        if (active && Array.isArray(json.items)) {
          setItems(json.items);
        }
      } catch {
        // Ignore network transient errors safely
      } finally {
        if (active) setLoading(false);
      }
    }, 180);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [query]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Insert Related Article Card"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
    >
      <div className="w-full max-w-lg rounded-2xl border border-border bg-[var(--admin-card)] p-5 shadow-2xl">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <h3 className="flex items-center gap-2 font-heading text-base font-bold text-text">
            <BookOpen className="h-4 w-4 text-brand-blue" />
            Insert Related Article Card
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-muted hover:text-text"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-3 space-y-3 text-xs">
          <div className="relative">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-3.5 w-3.5 text-muted" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search articles by headline or slug..."
              className="w-full rounded-xl border border-border bg-bg py-2 pr-3 pl-8 text-text focus:border-brand-blue focus:outline-none"
            />
          </div>

          <div className="max-h-64 space-y-1.5 overflow-y-auto rounded-xl border border-border p-2">
            {loading && <p className="p-3 text-center text-muted">Searching newsroom...</p>}
            {!loading && items.length === 0 && (
              <p className="p-3 text-center text-muted">No matching articles found.</p>
            )}
            {items.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() =>
                  onInsert({
                    slug: item.slug,
                    title: item.title,
                    category: item.categoryLabel || item.category,
                    image: item.thumbnailSrc || "",
                  })
                }
                className="hover:bg-surface-muted/40 flex w-full items-center gap-3 rounded-xl border border-transparent p-2 text-left transition hover:border-brand-blue"
              >
                {item.thumbnailSrc && (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={item.thumbnailSrc}
                    alt={item.title}
                    className="h-11 w-16 shrink-0 rounded-lg object-cover"
                  />
                )}
                <div className="min-w-0 flex-1">
                  <span className="text-[10px] font-bold tracking-wider text-brand-red uppercase">
                    {item.categoryLabel || item.category}
                  </span>
                  <p className="truncate font-semibold text-text">{item.title}</p>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
