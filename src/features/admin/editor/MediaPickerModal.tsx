"use client";

import { useCallback, useEffect, useState, type ChangeEvent } from "react";
import { RotateCcw, Search, Upload, X } from "lucide-react";
import { SafeImage } from "@/components/ui/SafeImage";
import { useAdminFeedback } from "../components/AdminToast";
import { uploadImageFileWithProgress } from "./uploadMedia";

interface MediaOption {
  id: string;
  url: string;
  filename: string;
  alt: string;
}

export function MediaPickerModal({
  open,
  onClose,
  onSelect,
}: {
  open: boolean;
  onClose: () => void;
  onSelect: (url: string, alt: string) => void;
}) {
  const { notify } = useAdminFeedback();
  const [items, setItems] = useState<MediaOption[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadStage, setUploadStage] = useState<"optimizing" | "uploading" | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [failedFile, setFailedFile] = useState<File | null>(null);

  const loadItems = useCallback(async (query = "") => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ limit: "36" });
      if (query.trim()) qs.set("search", query.trim());
      const r = await fetch(`/api/admin/media?${qs.toString()}`);
      const d = (await r.json()) as { items?: MediaOption[] };
      setItems(d.items ?? []);
    } catch {
      // Non-fatal
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    let active = true;
    void Promise.resolve().then(() => {
      if (active) return loadItems(search);
    });
    return () => {
      active = false;
    };
  }, [open, loadItems, search]);

  if (!open) return null;

  async function processFile(file: File | null | undefined) {
    if (!file) return;
    setUploading(true);
    setUploadStage("optimizing");
    setProgress(5);
    setErrorMsg("");
    setFailedFile(null);
    try {
      const data = await uploadImageFileWithProgress(file, "", (pct) => setProgress(pct), {
        kind: "general",
        onStage: (stage) => setUploadStage(stage),
      });
      setItems((prev) => [
        { id: data.id, url: data.url, filename: data.filename, alt: data.alt || "" },
        ...prev.filter((row) => row.id !== data.id),
      ]);
      setErrorMsg("");
      setFailedFile(null);
      notify("Image uploaded and added to Media Library.", "success");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Upload failed.";
      setErrorMsg(msg);
      setFailedFile(file);
      notify(msg, "error");
    } finally {
      setUploading(false);
      setUploadStage(null);
      setProgress(null);
    }
  }

  function handleUpload(e: ChangeEvent<HTMLInputElement>) {
    void processFile(e.target.files?.[0]);
    e.target.value = "";
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Choose image from Media Library"
      className="fixed inset-0 z-[85] flex items-center justify-center bg-bg/70 p-4 backdrop-blur-sm"
    >
      <div className="flex max-h-[85vh] w-full max-w-3xl flex-col rounded-2xl border border-border bg-[var(--admin-card)] shadow-glass">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-3.5">
          <h3 className="font-heading text-lg font-bold text-text">Media Library</h3>
          <div className="flex flex-1 items-center justify-end gap-2">
            <div className="relative max-w-[220px] flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search media..."
                className="w-full rounded-lg border border-border bg-bg py-1.5 pr-2.5 pl-8 text-xs text-text"
              />
            </div>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-brand-blue px-3 py-1.5 text-xs font-semibold text-on-brand">
              <Upload className="h-3.5 w-3.5" />
              <span>
                {uploading
                  ? uploadStage === "optimizing"
                    ? "Optimizing..."
                    : `Uploading ${progress ?? 0}%`
                  : "Upload New"}
              </span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif,image/gif,image/heic,image/heif,.heic,.heif"
                onChange={handleUpload}
                className="sr-only"
              />
            </label>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="rounded-lg p-1.5 text-muted hover:bg-[var(--admin-card-subtle)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {progress !== null && (
          <div className="h-1 w-full bg-border">
            <div
              className="h-full bg-brand-blue transition-[width] duration-150"
              style={{ width: `${progress}%` }}
            />
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="flex items-center justify-between gap-2 border-b border-brand-red/30 bg-[var(--admin-status-red-bg)] px-5 py-2 text-xs text-[var(--admin-status-red-text)]"
          >
            <span>{errorMsg}</span>
            <div className="flex items-center gap-2">
              {failedFile && (
                <button
                  type="button"
                  onClick={() => void processFile(failedFile)}
                  className="inline-flex items-center gap-1 rounded-md bg-brand-red px-2 py-0.5 text-[11px] font-bold text-on-brand"
                >
                  <RotateCcw className="h-3 w-3" />
                  Retry
                </button>
              )}
              <button type="button" onClick={() => setErrorMsg("")} className="underline">
                Dismiss
              </button>
            </div>
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-5">
          {loading ? (
            <p className="text-sm text-muted">Loading uploaded images...</p>
          ) : items.length === 0 ? (
            <p className="text-sm text-muted">
              No uploaded media yet. Use &ldquo;Upload Image&rdquo; above to add a photo.
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              {items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSelect(item.url, item.alt || item.filename);
                    onClose();
                  }}
                  className="group overflow-hidden rounded-xl border border-border bg-[var(--admin-card-subtle)] text-left hover:border-brand-blue"
                >
                  <div className="relative aspect-[16/10] w-full overflow-hidden">
                    <SafeImage
                      src={item.url}
                      alt={item.alt || item.filename}
                      fill
                      sizes="180px"
                      className="object-cover transition-transform group-hover:scale-105"
                    />
                  </div>
                  <p className="truncate px-2 py-1.5 text-[11px] font-medium text-text">
                    {item.filename}
                  </p>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
