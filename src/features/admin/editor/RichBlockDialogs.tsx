"use client";

import { useState } from "react";
import { Film, Images, PlaySquare, Upload, X } from "lucide-react";
import { EMBED_PROVIDER_LABELS, parseEmbedInput, type NormalizedEmbed } from "@/lib/embeds";
import { deriveImageAltText } from "@/lib/editorial";
import type { GalleryBlockItem } from "@/features/articles/GalleryBlockRenderer";
import { uploadImageFileWithProgress } from "./uploadMedia";

/* -------------------------------------------------------------------------- */
/* Embed Dialog                                                               */
/* -------------------------------------------------------------------------- */

interface EmbedDialogProps {
  onClose: () => void;
  onInsert: (payload: {
    embed: NormalizedEmbed;
    caption: string;
    align: "left" | "center" | "right" | "full";
    width: "sm" | "md" | "lg" | "full";
  }) => void;
}

export function EmbedDialog({ onClose, onInsert }: EmbedDialogProps) {
  const [rawInput, setRawInput] = useState("");
  const [caption, setCaption] = useState("");
  const [align, setAlign] = useState<"left" | "center" | "right" | "full">("center");
  const [width, setWidth] = useState<"sm" | "md" | "lg" | "full">("lg");

  const parsed = rawInput.trim() ? parseEmbedInput(rawInput) : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Insert Social or Media Embed"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
    >
      <div className="w-full max-w-xl rounded-2xl border border-border bg-[var(--admin-card)] p-5 shadow-2xl">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <h3 className="flex items-center gap-2 font-heading text-base font-bold text-text">
            <PlaySquare className="h-4 w-4 text-brand-red" />
            Insert Social, Audio, or Map Embed
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close embed dialog"
            className="rounded-lg p-1 text-muted hover:bg-surface-muted hover:text-text"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-3 text-sm">
          <div>
            <label className="mb-1 block text-xs font-semibold text-muted">
              Paste URL or Embed Snippet (YouTube, Instagram, X, Facebook, Threads, TikTok,
              LinkedIn, Reddit, Spotify, SoundCloud, Google Maps)
            </label>
            <textarea
              rows={3}
              value={rawInput}
              onChange={(e) => setRawInput(e.target.value)}
              placeholder="https://www.instagram.com/reel/... or https://x.com/user/status/..."
              className="w-full rounded-xl border border-border bg-bg p-3 text-xs text-text focus:border-brand-blue focus:outline-none"
            />
          </div>

          {rawInput.trim() && (
            <div className="rounded-xl border border-border bg-surface-muted/40 p-3 text-xs">
              {parsed ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="rounded-full bg-brand-blue/15 px-2.5 py-0.5 font-bold text-brand-blue">
                      Detected: {EMBED_PROVIDER_LABELS[parsed.provider]}
                    </span>
                    <span className="text-muted">Aspect: {parsed.aspectRatio}</span>
                  </div>
                  {parsed.iframeSrc ? (
                    <iframe
                      src={parsed.iframeSrc}
                      title="Embed live preview"
                      className="aspect-video w-full rounded-lg border border-border bg-bg"
                    />
                  ) : (
                    <p className="break-all text-muted">{parsed.url}</p>
                  )}
                </div>
              ) : (
                <p className="font-semibold text-brand-red">
                  Unsupported URL or disallowed embed host. Please paste a valid HTTPS link from a
                  supported platform.
                </p>
              )}
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-1">
              <label className="mb-1 block text-xs font-semibold text-muted">Alignment</label>
              <select
                value={align}
                onChange={(e) => setAlign(e.target.value as typeof align)}
                className="w-full rounded-xl border border-border bg-bg px-3 py-2 text-xs text-text"
              >
                <option value="center">Center</option>
                <option value="left">Left</option>
                <option value="right">Right</option>
                <option value="full">Full Width</option>
              </select>
            </div>
            <div className="sm:col-span-1">
              <label className="mb-1 block text-xs font-semibold text-muted">Width</label>
              <select
                value={width}
                onChange={(e) => setWidth(e.target.value as typeof width)}
                className="w-full rounded-xl border border-border bg-bg px-3 py-2 text-xs text-text"
              >
                <option value="sm">Compact</option>
                <option value="md">Medium</option>
                <option value="lg">Wide (Default)</option>
                <option value="full">Full Column</option>
              </select>
            </div>
            <div className="sm:col-span-1">
              <label className="mb-1 block text-xs font-semibold text-muted">Caption</label>
              <input
                type="text"
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="Optional caption"
                className="w-full rounded-xl border border-border bg-bg px-3 py-2 text-xs text-text"
              />
            </div>
          </div>
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-border px-4 py-2 text-xs font-semibold text-text hover:bg-surface-muted"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!parsed}
            onClick={() => parsed && onInsert({ embed: parsed, caption, align, width })}
            className="rounded-xl bg-brand-blue px-4 py-2 text-xs font-bold text-on-brand disabled:opacity-45"
          >
            Insert Embed
          </button>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Video Dialog                                                               */
/* -------------------------------------------------------------------------- */

interface VideoDialogProps {
  onClose: () => void;
  onInsert: (payload: { url: string; caption: string; width: "sm" | "md" | "lg" | "full" }) => void;
}

export function VideoDialog({ onClose, onInsert }: VideoDialogProps) {
  const [url, setUrl] = useState("");
  const [caption, setCaption] = useState("");
  const [width, setWidth] = useState<"sm" | "md" | "lg" | "full">("full");

  const valid = /^https?:\/\//i.test(url.trim()) || url.trim().startsWith("/");

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Insert Video"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
    >
      <div className="w-full max-w-md rounded-2xl border border-border bg-[var(--admin-card)] p-5 shadow-2xl">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <h3 className="flex items-center gap-2 font-heading text-base font-bold text-text">
            <Film className="h-4 w-4 text-brand-red" />
            Insert Video Block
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
              Video URL (.mp4, .webm, or YouTube / Reel URL)
            </label>
            <input
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://cdn.example.com/clip.mp4 or YouTube URL"
              className="w-full rounded-xl border border-border bg-bg px-3 py-2 text-text"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-muted">Caption (optional)</label>
            <input
              type="text"
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Ground footage credit or note"
              className="w-full rounded-xl border border-border bg-bg px-3 py-2 text-text"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-muted">Width</label>
            <select
              value={width}
              onChange={(e) => setWidth(e.target.value as typeof width)}
              className="w-full rounded-xl border border-border bg-bg px-3 py-2 text-text"
            >
              <option value="full">Full Column</option>
              <option value="lg">Wide</option>
              <option value="md">Medium</option>
            </select>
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
            onClick={() => onInsert({ url: url.trim(), caption: caption.trim(), width })}
            className="rounded-xl bg-brand-blue px-4 py-2 text-xs font-bold text-on-brand disabled:opacity-45"
          >
            Insert Video
          </button>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Gallery Dialog (multi-image computer upload + media picker)                */
/* -------------------------------------------------------------------------- */

interface GalleryDialogProps {
  onClose: () => void;
  onPickMediaImage: (callback: (url: string, alt?: string) => void) => void;
  onInsert: (payload: {
    items: GalleryBlockItem[];
    layout: "carousel" | "grid";
    caption: string;
  }) => void;
}

export function GalleryDialog({ onClose, onPickMediaImage, onInsert }: GalleryDialogProps) {
  const [items, setItems] = useState<GalleryBlockItem[]>([]);
  const [layout, setLayout] = useState<"carousel" | "grid">("carousel");
  const [caption, setCaption] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadStage, setUploadStage] = useState<"optimizing" | "uploading" | null>(null);
  const [error, setError] = useState("");
  const [failedFiles, setFailedFiles] = useState<File[]>([]);

  async function handleMultiUpload(files: FileList | File[] | null) {
    const list = files ? Array.from(files) : [];
    if (list.length === 0) return;
    setUploading(true);
    setUploadStage("optimizing");
    setError("");
    setFailedFiles([]);
    const next: GalleryBlockItem[] = [];
    const failed: File[] = [];
    try {
      for (let i = 0; i < list.length; i++) {
        const file = list[i]!;
        try {
          const asset = await uploadImageFileWithProgress(file, "", undefined, {
            kind: "body",
            onStage: (stage) => setUploadStage(stage),
          });
          next.push({
            src: asset.url,
            alt: deriveImageAltText({
              caption,
              headline: asset.alt,
              fallback: "Gallery photograph",
            }),
            width: asset.width,
            height: asset.height,
          });
        } catch (err) {
          failed.push(file);
          setError(err instanceof Error ? err.message : "Failed to upload gallery image.");
        }
      }
      if (next.length > 0) {
        setItems((prev) => [...prev, ...next]);
        if (failed.length === 0) setError("");
      }
      if (failed.length > 0) setFailedFiles(failed);
    } finally {
      setUploading(false);
      setUploadStage(null);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Insert Image Gallery"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
    >
      <div className="w-full max-w-xl rounded-2xl border border-border bg-[var(--admin-card)] p-5 shadow-2xl">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <h3 className="flex items-center gap-2 font-heading text-base font-bold text-text">
            <Images className="h-4 w-4 text-brand-blue" />
            Insert Image Gallery / Carousel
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
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-brand-blue px-3.5 py-2 font-bold text-on-brand">
              <Upload className="h-3.5 w-3.5" />
              {uploading
                ? uploadStage === "optimizing"
                  ? "Optimizing image..."
                  : "Uploading..."
                : "Upload Multiple Images"}
              <input
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp,image/avif,image/gif,image/heic,image/heif,.heic,.heif"
                className="sr-only"
                onChange={(e) => {
                  void handleMultiUpload(e.target.files);
                  e.target.value = "";
                }}
              />
            </label>
            <button
              type="button"
              onClick={() =>
                onPickMediaImage((url, alt) => {
                  setItems((prev) => [...prev, { src: url, alt: alt || "Gallery image" }]);
                })
              }
              className="rounded-xl border border-border px-3.5 py-2 font-semibold text-text hover:bg-surface-muted"
            >
              Add from Media Library
            </button>
          </div>

          {error && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-brand-red/30 bg-brand-red/10 px-3 py-2 text-xs font-semibold text-brand-red"
            >
              <span>{error}</span>
              {failedFiles.length > 0 && (
                <button
                  type="button"
                  onClick={() => void handleMultiUpload(failedFiles)}
                  className="rounded-lg bg-brand-red px-2 py-0.5 text-[11px] font-bold text-on-brand"
                >
                  Retry
                </button>
              )}
            </div>
          )}

          {items.length > 0 && (
            <div className="max-h-52 space-y-2 overflow-y-auto rounded-xl border border-border p-2.5">
              {items.map((item, idx) => (
                <div key={`${item.src}-${idx}`} className="flex items-center gap-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.src}
                    alt={item.alt}
                    className="h-12 w-16 shrink-0 rounded-lg object-cover"
                  />
                  <input
                    type="text"
                    value={item.caption || ""}
                    onChange={(e) => {
                      const val = e.target.value;
                      setItems((prev) =>
                        prev.map((row, rIdx) => (rIdx === idx ? { ...row, caption: val } : row))
                      );
                    }}
                    placeholder={`Caption for photo ${idx + 1}`}
                    className="min-w-0 flex-1 rounded-lg border border-border bg-bg px-2.5 py-1.5 text-text"
                  />
                  <button
                    type="button"
                    onClick={() => setItems((prev) => prev.filter((_, rIdx) => rIdx !== idx))}
                    className="rounded p-1 text-brand-red hover:bg-brand-red/10"
                    aria-label="Remove gallery photo"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-semibold text-muted">Display Layout</label>
              <select
                value={layout}
                onChange={(e) => setLayout(e.target.value as "carousel" | "grid")}
                className="w-full rounded-xl border border-border bg-bg px-3 py-2 text-text"
              >
                <option value="carousel">Swipeable Carousel</option>
                <option value="grid">Responsive Grid</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block font-semibold text-muted">Gallery Caption</label>
              <input
                type="text"
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="Overall gallery note"
                className="w-full rounded-xl border border-border bg-bg px-3 py-2 text-text"
              />
            </div>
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
            disabled={items.length === 0 || uploading}
            onClick={() => onInsert({ items, layout, caption: caption.trim() })}
            className="rounded-xl bg-brand-blue px-4 py-2 text-xs font-bold text-on-brand disabled:opacity-45"
          >
            Insert Gallery ({items.length})
          </button>
        </div>
      </div>
    </div>
  );
}
