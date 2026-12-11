"use client";

import Image from "next/image";
import { useCallback, useEffect, useState, type ChangeEvent, type DragEvent } from "react";
import { Check, Copy, Edit3, ImagePlus, Search, Trash2, UploadCloud } from "lucide-react";
import { cloudinaryImageLoader, isCloudinaryUrl } from "@/lib/cloudinary";
import { cn } from "@/lib/utils";
import { useAdminFeedback } from "../components/AdminToast";
import { uploadImageFileWithProgress } from "../editor/uploadMedia";

interface MediaItem {
  id: string;
  url: string;
  secure_url?: string;
  public_id?: string;
  avifUrl?: string;
  thumbUrl?: string;
  blurDataURL?: string;
  filename: string;
  mime: string;
  format?: string;
  size: number;
  bytes?: number;
  width: number;
  height: number;
  kind?: string;
  alt: string;
  inUse?: boolean;
  uploadedBy: string;
  createdAt: string;
}

interface MediaPayload {
  items: MediaItem[];
  total: number;
  unusedCount?: number;
  totalStorageBytes?: number;
  page: number;
  totalPages: number;
}

function formatStorageSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB";
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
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
  const [uploadStage, setUploadStage] = useState<"optimizing" | "uploading" | null>(null);
  const [uploadPercent, setUploadPercent] = useState<number | null>(null);
  const [uploadError, setUploadError] = useState("");
  const [failedFiles, setFailedFiles] = useState<File[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [editingAltId, setEditingAltId] = useState<string | null>(null);
  const [altDraft, setAltDraft] = useState("");
  const [search, setSearch] = useState("");
  const [filterMode, setFilterMode] = useState<"all" | "unused">("all");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkDeleting, setBulkDeleting] = useState(false);

  const refresh = useCallback(
    async (page = data.page, query = search, nextFilter: "all" | "unused" = filterMode) => {
      const qs = new URLSearchParams({ page: String(page), filter: nextFilter });
      if (query.trim()) qs.set("search", query.trim());
      const res = await fetch(`/api/admin/media?${qs.toString()}`);
      if (res.ok) {
        setData((await res.json()) as MediaPayload);
        setSelectedIds([]);
      }
    },
    [data.page, filterMode, search]
  );

  useEffect(() => {
    const onExternalUpload = () => {
      void refresh(1);
    };
    window.addEventListener("kbg:media-uploaded", onExternalUpload);
    return () => window.removeEventListener("kbg:media-uploaded", onExternalUpload);
  }, [refresh]);

  async function uploadFiles(files: FileList | File[] | null) {
    const list = files ? Array.from(files) : [];
    if (list.length === 0) return;
    setUploading(true);
    setUploadStage("optimizing");
    setUploadError("");
    setFailedFiles([]);
    let uploaded = 0;
    let deduplicated = 0;
    const retries: File[] = [];
    try {
      for (let i = 0; i < list.length; i += 1) {
        const file = list[i]!;
        const base = Math.round((i / list.length) * 100);
        setUploadPercent(base);
        try {
          const asset = await uploadImageFileWithProgress(
            file,
            "",
            (pct) => setUploadPercent(Math.min(99, Math.round(base + pct / list.length))),
            {
              kind: "general",
              onStage: (stage) => setUploadStage(stage),
            }
          );
          uploaded += 1;
          if (asset.deduplicated) deduplicated += 1;
        } catch (err) {
          retries.push(file);
          const msg = err instanceof Error ? err.message : `Failed to upload ${file.name}.`;
          setUploadError(msg);
          notify(msg, "error");
        }
      }
      if (retries.length > 0) setFailedFiles(retries);
      if (uploaded > 0) {
        setUploadError("");
        notify(
          deduplicated > 0
            ? `Processed ${uploaded} image(s) (${deduplicated} duplicate(s) reused from SHA-256 cache).`
            : `Uploaded ${uploaded} optimized image(s).`,
          "success"
        );
        await refresh(1);
      }
    } finally {
      setUploading(false);
      setUploadStage(null);
      setUploadPercent(null);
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
        "Deletion is blocked automatically if this image is used by any article, author, category, or site setting.",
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

  async function handleBulkDelete(ids?: string[]) {
    const targetIds = ids && ids.length > 0 ? ids : undefined;
    const ok = await confirmAction({
      title: targetIds
        ? `Delete ${targetIds.length} selected asset(s)?`
        : "Delete all unused media?",
      message:
        "Assets referenced by any article, author, category, or site setting are automatically skipped.",
      confirmLabel: "Delete Unused",
      destructive: true,
    });
    if (!ok) return;
    setBulkDeleting(true);
    try {
      const res = await fetch("/api/admin/media/bulk-delete", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(targetIds ? { ids: targetIds } : {}),
      });
      const json = (await res.json().catch(() => ({}))) as {
        deleted?: number;
        skippedInUse?: number;
        errors?: string[];
        error?: string;
      };
      if (!res.ok) {
        notify(json.error || "Bulk delete failed.", "error");
        return;
      }
      notify(
        `Deleted ${json.deleted ?? 0} unused asset(s)${
          json.skippedInUse ? ` (${json.skippedInUse} in use skipped)` : ""
        }.`,
        json.errors && json.errors.length > 0 ? "info" : "success"
      );
      await refresh(1);
    } finally {
      setBulkDeleting(false);
    }
  }

  async function copyUrl(item: MediaItem) {
    try {
      await navigator.clipboard.writeText(item.url);
      setCopiedId(item.id);
      notify("Image URL copied to clipboard.", "info");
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
            Upload newsroom images (JPEG, PNG, WebP, AVIF, HEIC up to 40 MB; animated GIFs up to 3
            MB). Auto-compressed before upload &amp; EXIF stripped.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative w-56">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                const next = e.target.value;
                setSearch(next);
                void refresh(1, next, filterMode);
              }}
              placeholder="Search filename or alt..."
              className="w-full rounded-xl border border-border bg-[var(--admin-card)] py-1.5 pr-3 pl-9 text-xs text-text focus:border-brand-blue focus:outline-none"
            />
          </div>
          <span className="rounded-pill bg-[var(--admin-status-blue-bg)] px-3 py-1 text-xs font-semibold text-[var(--admin-status-blue-text)]">
            {data.total} asset(s)
          </span>
          <span
            data-testid="media-total-storage"
            className="rounded-pill border border-border bg-[var(--admin-card)] px-3 py-1 text-xs font-semibold text-text"
          >
            Storage: {formatStorageSize(data.totalStorageBytes ?? 0)}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-border bg-[var(--admin-card)] p-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => {
              setFilterMode("all");
              void refresh(1, search, "all");
            }}
            className={cn(
              "rounded-lg px-3 py-1.5 transition-colors",
              filterMode === "all" ? "bg-brand-blue text-on-brand" : "text-muted hover:text-text"
            )}
          >
            All media
          </button>
          <button
            type="button"
            onClick={() => {
              setFilterMode("unused");
              void refresh(1, search, "unused");
            }}
            className={cn(
              "rounded-lg px-3 py-1.5 transition-colors",
              filterMode === "unused" ? "bg-brand-blue text-on-brand" : "text-muted hover:text-text"
            )}
          >
            Unused media ({data.unusedCount ?? 0})
          </button>
        </div>

        {canDelete && (
          <div className="flex flex-wrap items-center gap-2">
            {selectedIds.length > 0 && (
              <button
                type="button"
                disabled={bulkDeleting}
                onClick={() => void handleBulkDelete(selectedIds)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-brand-red px-3 py-1.5 text-xs font-semibold text-on-brand disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete Selected ({selectedIds.length})
              </button>
            )}
            {(data.unusedCount ?? 0) > 0 && (
              <button
                type="button"
                disabled={bulkDeleting}
                onClick={() => void handleBulkDelete()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-brand-red/40 bg-[var(--admin-status-red-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--admin-status-red-text)] hover:border-brand-red disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {bulkDeleting ? "Deleting..." : `Bulk Delete Unused (${data.unusedCount})`}
              </button>
            )}
          </div>
        )}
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
          accept="image/jpeg,image/png,image/webp,image/avif,image/gif,image/heic,image/heif,.heic,.heif"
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
          {uploading
            ? uploadStage === "optimizing"
              ? "Optimizing image..."
              : `Uploading optimized image${uploadPercent !== null ? ` (${uploadPercent}%)` : ""}...`
            : "Drop images here or click to upload"}
        </p>
        <p className="mt-1 text-xs text-muted">
          Up to 40 MB raw (auto-compressed &lt; 2 MB WebP / transparent PNG) • SHA-256 deduplicated
        </p>
        {uploading && uploadPercent !== null && (
          <div className="mt-3 h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-border">
            <div
              className="h-full bg-brand-blue transition-[width] duration-150"
              style={{ width: `${uploadPercent}%` }}
            />
          </div>
        )}
      </label>

      {uploadError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-brand-red/40 bg-[var(--admin-status-red-bg)] px-4 py-2.5 text-xs font-medium text-[var(--admin-status-red-text)]"
        >
          <span>{uploadError}</span>
          <div className="flex items-center gap-2">
            {failedFiles.length > 0 && (
              <button
                type="button"
                onClick={() => void uploadFiles(failedFiles)}
                className="rounded-lg bg-brand-red px-2.5 py-1 text-[11px] font-bold text-on-brand"
              >
                Retry Upload
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setUploadError("");
                setFailedFiles([]);
              }}
              className="font-bold underline"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {data.items.length === 0 ? (
        <div className="rounded-2xl border border-border bg-[var(--admin-card)] p-12 text-center text-sm text-muted shadow-card">
          {filterMode === "unused"
            ? "No unused media assets found. Every uploaded asset is referenced."
            : "No media assets uploaded yet. Upload images here or directly from the Article Editor."}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {data.items.map((item) => {
            const imgSrc = item.thumbUrl || item.url;
            const checked = selectedIds.includes(item.id);
            return (
              <div
                key={item.id}
                className="flex flex-col overflow-hidden rounded-2xl border border-border bg-[var(--admin-card)] shadow-card"
              >
                <div className="relative aspect-[16/10] w-full bg-surface">
                  <Image
                    src={imgSrc}
                    alt={item.alt || "Media asset preview"}
                    fill
                    loader={isCloudinaryUrl(imgSrc) ? cloudinaryImageLoader : undefined}
                    unoptimized={imgSrc.startsWith("/uploads/")}
                    sizes="(max-width: 768px) 100vw, 25vw"
                    className="object-cover"
                  />
                  <div className="absolute top-2 left-2 flex items-center gap-1.5">
                    {canDelete && !item.inUse && (
                      <label className="inline-flex cursor-pointer items-center rounded-md bg-[var(--admin-card)]/90 p-1 shadow-xs">
                        <input
                          type="checkbox"
                          checked={checked}
                          aria-label={`Select ${item.filename}`}
                          onChange={() =>
                            setSelectedIds((prev) =>
                              prev.includes(item.id)
                                ? prev.filter((id) => id !== item.id)
                                : [...prev, item.id]
                            )
                          }
                        />
                      </label>
                    )}
                    <span
                      className={cn(
                        "rounded-pill px-2 py-0.5 text-[10px] font-bold uppercase",
                        item.inUse
                          ? "bg-[var(--admin-status-green-bg)] text-[var(--admin-status-green-text)]"
                          : "bg-[var(--admin-card)]/90 text-muted"
                      )}
                    >
                      {item.inUse ? "In use" : "Unused"}
                    </span>
                  </div>
                </div>

                <div className="flex flex-1 flex-col justify-between gap-3 p-3.5">
                  <div className="space-y-1.5">
                    <p className="truncate text-xs font-semibold text-text" title={item.filename}>
                      {item.filename}
                    </p>
                    <p className="text-[11px] text-muted">
                      {item.width}x{item.height} • {formatStorageSize(item.bytes || item.size)} •{" "}
                      {(item.format || "webp").toUpperCase()}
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
            );
          })}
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
