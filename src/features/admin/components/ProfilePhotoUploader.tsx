"use client";

import { useEffect, useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { Check, Crop, ImagePlus, Loader2, Trash2, UploadCloud, X } from "lucide-react";
import { AuthorAvatar, isCustomAvatarUrl } from "@/components/ui/AuthorAvatar";
import { cn } from "@/lib/utils";
import {
  MAX_RAW_UPLOAD_BYTES,
  resolveImageMime,
  SUPPORTED_IMAGE_MIME_TYPES,
} from "../editor/imageCompress";
import { uploadImageFileWithProgress } from "../editor/uploadMedia";

const MAX_GIF_BYTES = 3 * 1024 * 1024;

interface PendingCrop {
  objectUrl: string;
  filename: string;
  mime: string;
  naturalWidth: number;
  naturalHeight: number;
}

interface ProfilePhotoUploaderProps {
  value: string;
  name: string;
  onChange: (nextUrl: string) => void;
  onError?: (msg: string) => void;
  onSuccess?: (msg: string) => void;
}

export function ProfilePhotoUploader({
  value,
  name,
  onChange,
  onError,
  onSuccess,
}: ProfilePhotoUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadStage, setUploadStage] = useState<"optimizing" | "uploading" | null>(null);
  const [progress, setProgress] = useState(0);
  const [errorMsg, setErrorMsg] = useState("");
  const [pending, setPending] = useState<PendingCrop | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offsetX, setOffsetX] = useState(50);
  const [offsetY, setOffsetY] = useState(50);

  useEffect(() => {
    return () => {
      if (pending?.objectUrl) URL.revokeObjectURL(pending.objectUrl);
    };
  }, [pending]);

  function reportError(msg: string) {
    setErrorMsg(msg);
    onError?.(msg);
  }

  async function validateAndPrepareFile(file: File | undefined | null) {
    if (!file) return;
    setErrorMsg("");

    const resolvedMime = resolveImageMime(file);
    if (!resolvedMime || !SUPPORTED_IMAGE_MIME_TYPES.has(resolvedMime)) {
      reportError("Only JPEG, PNG, WebP, AVIF, HEIC, or GIF photos are supported.");
      return;
    }
    if (resolvedMime === "image/gif" && file.size > MAX_GIF_BYTES) {
      reportError("GIF avatars cannot exceed 3 MB.");
      return;
    }
    if (file.size > MAX_RAW_UPLOAD_BYTES) {
      reportError("Profile photo exceeds the 40 MB raw upload limit.");
      return;
    }

    // Prefer createImageBitmap (EXIF orientation aware) and normalize unreadable browser previews directly through server Sharp if under 8 MB
    if (typeof createImageBitmap === "function") {
      try {
        const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
        const canvas = document.createElement("canvas");
        const maxSide = 1200;
        const scale = Math.min(1, maxSide / Math.max(bitmap.width || 1, bitmap.height || 1));
        const w = Math.max(1, Math.round(bitmap.width * scale));
        const h = Math.max(1, Math.round(bitmap.height * scale));
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(bitmap, 0, 0, w, h);
          bitmap.close();
          const previewBlob = await new Promise<Blob | null>((resolve) =>
            canvas.toBlob(resolve, resolvedMime === "image/png" ? "image/png" : "image/webp", 0.9)
          );
          if (previewBlob) {
            const objectUrl = URL.createObjectURL(previewBlob);
            if (pending?.objectUrl) URL.revokeObjectURL(pending.objectUrl);
            setErrorMsg("");
            setZoom(1);
            setOffsetX(50);
            setOffsetY(50);
            setPending({
              objectUrl,
              filename: file.name,
              mime: previewBlob.type || resolvedMime,
              naturalWidth: w,
              naturalHeight: h,
            });
            return;
          }
        } else {
          bitmap.close();
        }
      } catch {
        // Fallback to direct <img> preview or direct upload if browser cannot decode natively
      }
    }

    const objectUrl = URL.createObjectURL(file);
    const img = new window.Image();
    img.onload = () => {
      if (pending?.objectUrl) URL.revokeObjectURL(pending.objectUrl);
      setErrorMsg("");
      setZoom(1);
      setOffsetX(50);
      setOffsetY(50);
      setPending({
        objectUrl,
        filename: file.name,
        mime: resolvedMime,
        naturalWidth: img.naturalWidth || 400,
        naturalHeight: img.naturalHeight || 400,
      });
    };
    img.onerror = async () => {
      URL.revokeObjectURL(objectUrl);
      // Fallback: let the server Sharp pipeline optimize and store formats the browser preview could not decode
      setUploading(true);
      setUploadStage("uploading");
      setProgress(15);
      try {
        const uploaded = await uploadImageFileWithProgress(
          file,
          `${name || "Author"} profile photo`,
          (pct) => setProgress(pct),
          {
            kind: "avatar",
            filename: file.name,
            onStage: (stage) => setUploadStage(stage),
          }
        );
        setErrorMsg("");
        onChange(uploaded.url);
        onSuccess?.("Profile photo uploaded.");
      } catch (err) {
        reportError(
          err instanceof Error
            ? err.message
            : "Could not read image dimensions. Choose a JPG, PNG, or WebP photo."
        );
      } finally {
        setUploading(false);
        setUploadStage(null);
        setProgress(0);
      }
    };
    img.src = objectUrl;
  }

  async function renderCroppedBlob(crop: PendingCrop): Promise<Blob> {
    const img = new window.Image();
    img.src = crop.objectUrl;
    await new Promise<void>((resolve, reject) => {
      if (img.complete) return resolve();
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("Failed to decode image for crop."));
    });

    const TARGET_SIZE = 400;
    const canvas = document.createElement("canvas");
    canvas.width = TARGET_SIZE;
    canvas.height = TARGET_SIZE;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas unavailable.");

    const minDim = Math.min(crop.naturalWidth, crop.naturalHeight);
    const cropSize = minDim / Math.max(1, zoom);
    const maxShiftX = Math.max(0, crop.naturalWidth - cropSize);
    const maxShiftY = Math.max(0, crop.naturalHeight - cropSize);
    const sx = Math.round((offsetX / 100) * maxShiftX);
    const sy = Math.round((offsetY / 100) * maxShiftY);

    ctx.drawImage(img, sx, sy, cropSize, cropSize, 0, 0, TARGET_SIZE, TARGET_SIZE);

    const outMime = crop.mime === "image/png" ? "image/png" : "image/webp";
    return new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error("Failed to encode cropped photo."))),
        outMime,
        0.86
      );
    });
  }

  async function handleConfirmCropAndUpload() {
    if (!pending || uploading) return;
    setUploading(true);
    setUploadStage("optimizing");
    setProgress(5);
    setErrorMsg("");
    try {
      const croppedBlob = await renderCroppedBlob(pending);
      const ext = croppedBlob.type === "image/png" ? "png" : "webp";
      const safeName = `${pending.filename.replace(/\.[^.]+$/, "")}-avatar.${ext}`;
      const uploaded = await uploadImageFileWithProgress(
        croppedBlob,
        `${name || "Author"} profile photo`,
        (pct) => setProgress(pct),
        {
          kind: "avatar",
          filename: safeName,
          onStage: (stage) => setUploadStage(stage),
        }
      );
      setErrorMsg("");
      onChange(uploaded.url);
      onSuccess?.("Profile photo uploaded.");
      URL.revokeObjectURL(pending.objectUrl);
      setPending(null);
    } catch (err) {
      reportError(err instanceof Error ? err.message : "Failed to upload profile photo.");
    } finally {
      setUploading(false);
      setUploadStage(null);
      setProgress(0);
    }
  }

  function handleInputChange(e: ChangeEvent<HTMLInputElement>) {
    void validateAndPrepareFile(e.target.files?.[0]);
    e.target.value = "";
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragging(false);
    void validateAndPrepareFile(e.dataTransfer.files?.[0]);
  }

  const hasPhoto = isCustomAvatarUrl(value);

  return (
    <div className="space-y-3 rounded-xl border border-border bg-[var(--admin-card-subtle)] p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-text">Profile Photo (400×400 Square)</span>
        {hasPhoto && !pending && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="inline-flex items-center gap-1 rounded-lg border border-border bg-[var(--admin-card)] px-2.5 py-1 text-[11px] font-semibold text-text hover:border-brand-blue"
            >
              <ImagePlus className="h-3 w-3" />
              Replace
            </button>
            <button
              type="button"
              onClick={() => {
                onChange("");
                setErrorMsg("");
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-border bg-[var(--admin-card)] px-2.5 py-1 text-[11px] font-semibold text-[var(--admin-status-red-text)] hover:bg-[var(--admin-status-red-bg)]"
            >
              <Trash2 className="h-3 w-3" />
              Remove
            </button>
          </div>
        )}
      </div>

      {pending ? (
        <div className="space-y-3 rounded-xl border border-border bg-[var(--admin-card)] p-3">
          <div className="flex flex-wrap items-center gap-4">
            <div className="relative h-28 w-28 shrink-0 overflow-hidden rounded-xl border-2 border-brand-blue bg-surface">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={pending.objectUrl}
                alt="Square crop preview"
                className="h-full w-full object-cover"
                style={{
                  objectPosition: `${offsetX}% ${offsetY}%`,
                  transform: `scale(${zoom})`,
                  transformOrigin: `${offsetX}% ${offsetY}%`,
                }}
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-full ring-2 ring-white/80"
              />
            </div>

            <div className="min-w-[180px] flex-1 space-y-2 text-xs">
              <p className="flex items-center gap-1.5 font-semibold text-text">
                <Crop className="h-3.5 w-3.5 text-brand-blue" />
                Adjust Square Crop
              </p>
              <label className="block">
                <span className="text-[11px] text-muted">Zoom ({zoom.toFixed(1)}×)</span>
                <input
                  type="range"
                  min={1}
                  max={2.5}
                  step={0.1}
                  value={zoom}
                  onChange={(e) => setZoom(Number(e.target.value))}
                  className="w-full accent-brand-blue"
                />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="text-[11px] text-muted">Horizontal</span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={offsetX}
                    onChange={(e) => setOffsetX(Number(e.target.value))}
                    className="w-full accent-brand-blue"
                  />
                </label>
                <label className="block">
                  <span className="text-[11px] text-muted">Vertical</span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={offsetY}
                    onChange={(e) => setOffsetY(Number(e.target.value))}
                    className="w-full accent-brand-blue"
                  />
                </label>
              </div>
            </div>
          </div>

          {uploading && (
            <div className="space-y-1">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface">
                <div
                  className="h-full bg-brand-blue transition-all duration-150"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <p className="text-[11px] font-semibold text-muted">
                {uploadStage === "optimizing"
                  ? "Optimizing image..."
                  : `Uploading photo... ${progress}%`}
              </p>
            </div>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              disabled={uploading}
              onClick={() => {
                URL.revokeObjectURL(pending.objectUrl);
                setPending(null);
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-text disabled:opacity-50"
            >
              <X className="h-3.5 w-3.5" />
              Cancel
            </button>
            <button
              type="button"
              disabled={uploading}
              onClick={() => void handleConfirmCropAndUpload()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-brand-blue px-3.5 py-1.5 text-xs font-semibold text-on-brand disabled:opacity-60"
            >
              {uploading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Check className="h-3.5 w-3.5" />
              )}
              <span>{uploading ? `Uploading ${progress}%` : "Upload Cropped Photo"}</span>
            </button>
          </div>
        </div>
      ) : (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          className={cn(
            "flex flex-wrap items-center gap-4 rounded-xl border-2 border-dashed p-3 transition-colors",
            dragging ? "border-brand-blue bg-[var(--admin-status-blue-bg)]/30" : "border-border"
          )}
        >
          <AuthorAvatar src={value} name={name || "Author"} size="lg" />
          <div className="min-w-[180px] flex-1 space-y-1.5">
            <p className="text-xs font-medium text-text">
              {hasPhoto
                ? "Current profile photo active."
                : "No photo set — displaying colored initials avatar."}
            </p>
            <p className="text-[11px] text-muted">
              Drag &amp; drop an image here, or choose from your computer (JPEG, PNG, WebP, AVIF,
              HEIC ≤ 40 MB, auto-optimized to 400×400).
            </p>
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--admin-card)] px-3 py-1.5 text-xs font-semibold text-text ring-1 ring-border hover:ring-brand-blue"
            >
              <UploadCloud className="h-3.5 w-3.5 text-brand-blue" />
              <span>{hasPhoto ? "Choose New Photo" : "Upload Profile Photo"}</span>
            </button>
          </div>
        </div>
      )}

      <input
        ref={inputRef}
        type="file"
        aria-label="Choose profile photo file"
        accept="image/jpeg,image/png,image/webp,image/avif,image/gif,image/heic,image/heif,.heic,.heif"
        onChange={handleInputChange}
        className="sr-only"
      />

      {errorMsg && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-[var(--admin-status-red-text)]"
        >
          <span>{errorMsg}</span>
          {pending && (
            <button
              type="button"
              onClick={() => void handleConfirmCropAndUpload()}
              className="rounded-md bg-brand-red px-2 py-0.5 text-[11px] font-bold text-on-brand"
            >
              Retry
            </button>
          )}
        </div>
      )}
    </div>
  );
}
