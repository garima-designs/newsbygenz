"use client";

import { useEffect, useState, type ChangeEvent } from "react";
import { Upload, X } from "lucide-react";
import { SafeImage } from "@/components/ui/SafeImage";
import { useAdminFeedback } from "../components/AdminToast";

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
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (!open) return;
    let active = true;
    Promise.resolve()
      .then(() => {
        if (active) setLoading(true);
        return fetch("/api/admin/media?limit=30");
      })
      .then((r) => r.json())
      .then((d: { items?: MediaOption[] }) => {
        if (active) setItems(d.items ?? []);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open]);

  if (!open) return null;

  async function handleUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("alt", file.name.replace(/\.[^.]+$/, ""));
      const res = await fetch("/api/admin/media", { method: "POST", body: formData });
      const data = (await res.json()) as MediaOption & { error?: string };
      if (!res.ok) {
        notify(data.error || "Upload failed.", "error");
        return;
      }
      setItems((prev) => [data, ...prev]);
      notify("Image uploaded.", "success");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Choose image from Media Library"
      className="fixed inset-0 z-[85] flex items-center justify-center bg-bg/70 p-4 backdrop-blur-sm"
    >
      <div className="flex max-h-[85vh] w-full max-w-3xl flex-col rounded-2xl border border-border bg-[var(--admin-card)] shadow-glass">
        <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
          <h3 className="font-heading text-lg font-bold text-text">Media Library</h3>
          <div className="flex items-center gap-2">
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-brand-blue px-3 py-1.5 text-xs font-semibold text-on-brand">
              <Upload className="h-3.5 w-3.5" />
              <span>{uploading ? "Uploading..." : "Upload Image"}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif"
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
