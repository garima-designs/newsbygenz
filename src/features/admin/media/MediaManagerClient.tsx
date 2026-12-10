"use client";

import Image from "next/image";
import { useState, type ChangeEvent, type DragEvent } from "react";
import { Check, Copy, Edit3, ImagePlus, Search, Trash2, UploadCloud } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAdminFeedback } from "../components/AdminToast";

interface MediaItem {
  id: string;
  url: string;
  avifUrl?: string;
  thumbUrl?: string;
  blurDataURL?: string;
  filename: string;
  mime: string;
  size: number;
  width: number;
  height: number;
  alt: string;
  uploadedBy: string;
  createdAt: string;
}

interface MediaPayload {
  items: MediaItem[];
  total: number;
  page: number;
  totalPages: number;
}

export function MediaManagerClient({
  initialData,
  canDelete,
}: {
  initialData: MediaPayload;
  canDelete: boolean;
}) {
  const { notify, confirmAction } = useAdminFeedback();
  const [data, setData] = useState<MediaPayload>(initialData);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [editingAltId, setEditingAltId] = useState<string | null>(null);
  const [altDraft, setAltDraft] = useState("");
  const [search, setSearch] = useState("");

  async function refresh(page = data.page, query = search) {
    const qs = new URLSearchParams({ page: String(page) });
    if (query.trim()) qs.set("search", query.trim());
    const res = await fetch(`/api/admin/media?${qs.toString()}`);
    if (res.ok) {
      setData((await res.json()) as MediaPayload);
    }
  }

  async function uploadFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setUploading(true);
    let uploaded = 0;
    try {
      for (const file of Array.from(files)) {
        const fd = new FormData();
        fd.append("file", file);
        const res = await fetch("/api/admin/media", { method: "POST", body: fd });
        if (res.ok) {
          uploaded += 1;
        } else {
          const j = (await res.json().catch(() => ({}))) as { error?: string };
          notify(j.error || `Failed to upload ${file.name}.`, "error");
        }
      }
      if (uploaded > 0) {
        notify(`Uploaded ${uploaded} image(s) (WebP/AVIF optimised).`, "success");
        await refresh(1);
      }
    } finally {
      setUploading(false);
    }
  }

  function onDrop(e: DragEvent<HTMLLabelElement>) {
    e.preventDefault();
    setDragging(false);
    void uploadFiles(e.dataTransfer.files);
  }

  function onFileInput(e: ChangeEvent<HTMLInputElement>) {
    void uploadFiles(e.target.files);
    e.target.value = "";
  }

  async function saveAlt(item: MediaItem) {
    const res = await fetch(`/api/admin/media/${item.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ alt: altDraft }),
    });
    if (res.ok) {
      notify("Alt text updated.", "success");
      setEditingAltId(null);
      await refresh();
    } else {
      const j = (await res.json().catch(() => ({}))) as { error?: string };
      notify(j.error || "Could not update alt text.", "error");
    }
  }

  async function handleDelete(item: MediaItem) {
    const ok = await confirmAction({
      title: `Delete "${item.filename}"?`,
      message:
        "Deletion is blocked automatically if this image is used by any article or category.",
      confirmLabel: "Delete Asset",
      destructive: true,
    });
    if (!ok) return;
    const res = await fetch(`/api/admin/media/${item.id}`, { method: "DELETE" });
    if (res.ok) {
      notify("Media deleted.", "success");
      await refresh();
    } else {
      const j = (await res.json().catch(() => ({}))) as { error?: string };
      notify(j.error || "Could not delete media.", "error");
    }
  }

  async function copyUrl(item: MediaItem) {
    try {
      await navigator.clipboard.writeText(item.url);
      setCopiedId(item.id);
      notify("Image path copied to clipboard.", "info");
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      notify(item.url, "info");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-muted">Dashboard &gt; Media</p>
          <h1 className="font-heading text-2xl font-bold text-text sm:text-3xl">Media Library</h1>
          <p className="mt-0.5 text-sm text-muted">
            Upload newsroom images (JPEG, PNG, WebP, AVIF up to 5MB). Automatically compressed to
            WebP + AVIF with blur placeholders.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-56">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                const next = e.target.value;
                setSearch(next);
                void refresh(1, next);
              }}
              placeholder="Search filename or alt..."
              className="w-full rounded-xl border border-border bg-[var(--admin-card)] py-1.5 pr-3 pl-9 text-xs text-text focus:border-brand-blue focus:outline-none"
            />
          </div>
          <span className="rounded-pill bg-[var(--admin-status-blue-bg)] px-3 py-1 text-xs font-semibold text-[var(--admin-status-blue-text)]">
            {data.total} asset(s)
          </span>
        </div>
      </div>

      <label
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={cn(
          "flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-8 text-center transition",
          dragging
            ? "border-primary bg-[var(--admin-status-blue-bg)]/40"
            : "border-border bg-[var(--admin-card)] hover:border-primary/60"
        )}
      >
        <input
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp,image/avif"
          onChange={onFileInput}
          className="sr-only"
          disabled={uploading}
        />
        <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--admin-status-blue-bg)] text-[var(--admin-status-blue-text)]">
          {uploading ? (
            <UploadCloud className="h-6 w-6 animate-bounce" />
          ) : (
            <ImagePlus className="h-6 w-6" />
          )}
        </span>
        <p className="mt-3 text-sm font-semibold text-text">
          {uploading ? "Optimising and storing images..." : "Drop images here or click to upload"}
        </p>
        <p className="mt-1 text-xs text-muted">
          Max 5 MB per file • Magic-byte validated • Local WebP/AVIF pipeline
        </p>
      </label>

      {data.items.length === 0 ? (
        <div className="rounded-2xl border border-border bg-[var(--admin-card)] p-12 text-center text-sm text-muted shadow-card">
          No media assets uploaded yet. Upload images here or directly from the Article Editor.
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {data.items.map((item) => (
            <div
              key={item.id}
              className="flex flex-col overflow-hidden rounded-2xl border border-border bg-[var(--admin-card)] shadow-card"
            >
              <div className="relative aspect-[16/10] w-full bg-surface">
                <Image
                  src={item.thumbUrl || item.url}
                  alt={item.alt || item.filename}
                  fill
                  unoptimized={(item.thumbUrl || item.url).startsWith("/uploads/")}
                  sizes="(max-width: 768px) 100vw, 25vw"
                  className="object-cover"
                />
              </div>

              <div className="flex flex-1 flex-col justify-between gap-3 p-3.5">
                <div className="space-y-1.5">
                  <p className="truncate text-xs font-semibold text-text" title={item.filename}>
                    {item.filename}
                  </p>
                  <p className="text-[11px] text-muted">
                    {item.width}x{item.height} • {Math.round(item.size / 1024)} KB •{" "}
                    {item.uploadedBy}
                  </p>

                  {editingAltId === item.id ? (
                    <div className="flex items-center gap-1.5 pt-1">
                      <input
                        type="text"
                        value={altDraft}
                        onChange={(e) => setAltDraft(e.target.value)}
                        placeholder="Describe image alt text..."
                        className="w-full rounded-lg border border-border bg-surface px-2 py-1 text-xs text-text focus:border-primary focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => void saveAlt(item)}
                        className="rounded-lg bg-primary px-2 py-1 text-[11px] font-semibold text-on-brand"
                      >
                        Save
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <p className="line-clamp-1 text-xs text-muted" title={item.alt}>
                        Alt: {item.alt || "Missing alt text"}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingAltId(item.id);
                          setAltDraft(item.alt);
                        }}
                        title="Edit alt text"
                        className="shrink-0 text-muted hover:text-primary"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-border pt-2.5">
                  <button
                    type="button"
                    onClick={() => void copyUrl(item)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 py-1 text-xs font-semibold text-text hover:border-primary hover:text-primary"
                  >
                    {copiedId === item.id ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[var(--admin-status-green-text)]" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copy URL
                      </>
                    )}
                  </button>
                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => void handleDelete(item)}
                      title="Delete asset"
                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-border text-muted hover:border-primary hover:text-[var(--admin-status-red-text)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {data.totalPages > 1 && (
        <div className="flex items-center justify-between text-xs text-muted">
          <span>
            Page {data.page} of {data.totalPages}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={data.page <= 1}
              onClick={() => void refresh(Math.max(1, data.page - 1))}
              className="rounded-lg border border-border px-3 py-1 font-semibold text-text disabled:opacity-40"
            >
              Prev
            </button>
            <button
              type="button"
              disabled={data.page >= data.totalPages}
              onClick={() => void refresh(Math.min(data.totalPages, data.page + 1))}
              className="rounded-lg border border-border px-3 py-1 font-semibold text-text disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
