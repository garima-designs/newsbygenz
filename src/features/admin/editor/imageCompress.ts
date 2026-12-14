"use client";

export type CompressImageKind = "cover" | "body" | "avatar" | "general";

export const MAX_RAW_UPLOAD_BYTES = 40 * 1024 * 1024;
export const SERVER_TRANSFER_MAX_BYTES = 8 * 1024 * 1024;
export const TARGET_COMPRESSED_BYTES = 2 * 1024 * 1024;
export const MAX_ANIMATED_GIF_BYTES = 3 * 1024 * 1024;

export const SUPPORTED_IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
  "image/gif",
  "image/heic",
  "image/heif",
]);

const SUPPORTED_EXT_TO_MIME: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".gif": "image/gif",
  ".heic": "image/heic",
  ".heif": "image/heif",
};

const MIME_ALIASES: Record<string, string> = {
  "image/jpg": "image/jpeg",
  "image/pjpeg": "image/jpeg",
  "image/x-png": "image/png",
  "image/x-webp": "image/webp",
  "image/heic-sequence": "image/heic",
  "image/heif-sequence": "image/heif",
};

export function resolveImageMime(file: File | Blob): string {
  const cleaned = (file.type || "").split(";")[0].toLowerCase().trim();
  const normalized = MIME_ALIASES[cleaned] ?? cleaned;
  if (normalized && SUPPORTED_IMAGE_MIME_TYPES.has(normalized)) {
    return normalized;
  }
  if (file instanceof File) {
    const lower = file.name.toLowerCase();
    for (const [ext, mime] of Object.entries(SUPPORTED_EXT_TO_MIME)) {
      if (lower.endsWith(ext)) return mime;
    }
  }
  return normalized;
}

export function getMaxEdgeForKind(kind: CompressImageKind = "general"): number {
  if (kind === "cover") return 1920;
  if (kind === "avatar") return 400;
  return 1600;
}

async function isAnimatedGif(file: Blob): Promise<boolean> {
  try {
    const slice = await file.slice(0, Math.min(file.size, 256 * 1024)).arrayBuffer();
    const bytes = new Uint8Array(slice);
    let frames = 0;
    for (let i = 6; i < bytes.length - 3; i += 1) {
      if (bytes[i] === 0x21 && bytes[i + 1] === 0xf9 && bytes[i + 2] === 0x04) {
        frames += 1;
        if (frames >= 2) return true;
      }
    }
    return false;
  } catch {
    return false;
  }
}

function replaceExtension(filename: string, ext: "webp" | "png"): string {
  const stem = filename.replace(/\.[^.]+$/, "") || "image";
  return `${stem}.${ext}`;
}

function runWorkerCompression(
  file: Blob,
  maxEdge: number,
  maybeAlpha: boolean
): Promise<{ blob: Blob; mime: "image/webp" | "image/png"; width: number; height: number }> {
  return new Promise((resolve, reject) => {
    if (typeof Worker === "undefined" || typeof OffscreenCanvas === "undefined") {
      reject(new Error("Worker compression unavailable."));
      return;
    }
    const id = Math.random().toString(36).slice(2);
    let worker: Worker;
    try {
      worker = new Worker("/workers/image-compress.js");
    } catch (err) {
      reject(err instanceof Error ? err : new Error("Failed to start image worker."));
      return;
    }

    const timer = setTimeout(() => {
      worker.terminate();
      reject(new Error("Image optimization timed out."));
    }, 30_000);

    worker.onmessage = (evt: MessageEvent) => {
      const payload = evt.data as
        | {
            id?: string;
            ok: true;
            blob: Blob;
            mime: "image/webp" | "image/png";
            width: number;
            height: number;
          }
        | { id?: string; ok: false; error?: string };
      if (payload?.id !== id) return;
      clearTimeout(timer);
      worker.terminate();
      if (payload.ok && payload.blob) {
        resolve({
          blob: payload.blob,
          mime: payload.mime,
          width: payload.width,
          height: payload.height,
        });
      } else {
        reject(new Error((payload as { error?: string }).error || "Worker compression failed."));
      }
    };

    worker.onerror = () => {
      clearTimeout(timer);
      worker.terminate();
      reject(new Error("Image worker crashed."));
    };

    worker.postMessage({ id, file, maxEdge, maybeAlpha });
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, mime: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => {
        if (b && b.size > 0) resolve(b);
        else reject(new Error("Browser failed to encode compressed image."));
      },
      mime,
      quality
    );
  });
}

function hasCanvasTransparency(ctx: CanvasRenderingContext2D, w: number, h: number): boolean {
  try {
    const data = ctx.getImageData(0, 0, w, h).data;
    for (let i = 3; i < data.length; i += 4) {
      if (data[i] < 255) return true;
    }
    return false;
  } catch {
    return false;
  }
}

async function runMainThreadCompression(
  file: Blob,
  maxEdge: number,
  maybeAlpha: boolean
): Promise<{ blob: Blob; mime: "image/webp" | "image/png"; width: number; height: number }> {
  if (typeof document === "undefined") {
    throw new Error("Canvas compression requires browser DOM.");
  }

  let srcW = 0;
  let srcH = 0;
  let drawSource: CanvasImageSource;
  let cleanup: (() => void) | null = null;

  if (typeof createImageBitmap === "function") {
    let bitmap: ImageBitmap;
    try {
      bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    } catch {
      bitmap = await createImageBitmap(file);
    }
    srcW = bitmap.width;
    srcH = bitmap.height;
    drawSource = bitmap;
    cleanup = () => bitmap.close();
  } else {
    const url = URL.createObjectURL(file);
    const img = new window.Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("Unable to decode image."));
      img.src = url;
    });
    srcW = img.naturalWidth || 1;
    srcH = img.naturalHeight || 1;
    drawSource = img;
    cleanup = () => URL.revokeObjectURL(url);
  }

  try {
    const scale = Math.min(1, maxEdge / Math.max(srcW, srcH, 1));
    let outW = Math.max(1, Math.round(srcW * scale));
    let outH = Math.max(1, Math.round(srcH * scale));

    let canvas = document.createElement("canvas");
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) throw new Error("2D canvas context unavailable.");
    ctx.drawImage(drawSource, 0, 0, outW, outH);

    const keepPng = Boolean(maybeAlpha && hasCanvasTransparency(ctx, outW, outH));
    let blob: Blob | null = null;

    if (keepPng) {
      blob = await canvasToBlob(canvas, "image/png");
      while (blob.size > TARGET_COMPRESSED_BYTES && Math.max(outW, outH) > 480) {
        outW = Math.max(1, Math.round(outW * 0.82));
        outH = Math.max(1, Math.round(outH * 0.82));
        const nextCanvas = document.createElement("canvas");
        nextCanvas.width = outW;
        nextCanvas.height = outH;
        const nextCtx = nextCanvas.getContext("2d");
        if (!nextCtx) break;
        nextCtx.drawImage(canvas, 0, 0, outW, outH);
        canvas = nextCanvas;
        blob = await canvasToBlob(canvas, "image/png");
      }
    } else {
      for (const q of [0.82, 0.74, 0.64, 0.54]) {
        blob = await canvasToBlob(canvas, "image/webp", q);
        if (blob.size <= TARGET_COMPRESSED_BYTES) break;
      }
      while (blob && blob.size > TARGET_COMPRESSED_BYTES && Math.max(outW, outH) > 640) {
        outW = Math.max(1, Math.round(outW * 0.8));
        outH = Math.max(1, Math.round(outH * 0.8));
        const nextCanvas = document.createElement("canvas");
        nextCanvas.width = outW;
        nextCanvas.height = outH;
        const nextCtx = nextCanvas.getContext("2d");
        if (!nextCtx) break;
        nextCtx.drawImage(canvas, 0, 0, outW, outH);
        canvas = nextCanvas;
        blob = await canvasToBlob(canvas, "image/webp", 0.72);
      }
    }

    if (!blob) throw new Error("Failed to compress image.");
    return {
      blob,
      mime: keepPng ? "image/png" : "image/webp",
      width: outW,
      height: outH,
    };
  } finally {
    cleanup?.();
  }
}

export interface CompressedUploadResult {
  file: File | Blob;
  filename: string;
  compressed: boolean;
}

/**
 * Compresses large photos client-side before upload:
 * - Accepts raw files up to 40 MB (animated GIFs max 3 MB)
 * - Outputs WebP (~0.8, < 2 MB) or transparent PNG (when alpha < 255)
 * - Falls back to original only if <= 8 MB server transfer cap
 */
export async function compressImageForUpload(
  file: File | Blob,
  kind: CompressImageKind = "general",
  fallbackFilename = "image.webp"
): Promise<CompressedUploadResult> {
  const filename = file instanceof File ? file.name : fallbackFilename;
  const mime = resolveImageMime(file);

  if (mime === "image/gif") {
    const animated = await isAnimatedGif(file);
    if (animated) {
      if (file.size > MAX_ANIMATED_GIF_BYTES) {
        throw new Error("Animated GIF exceeds the 3 MB size limit.");
      }
      return { file, filename, compressed: false };
    }
  }

  const maxEdge = getMaxEdgeForKind(kind);
  const maybeAlpha = mime === "image/png" || mime === "image/webp" || mime === "image/avif";

  try {
    let res: { blob: Blob; mime: "image/webp" | "image/png"; width: number; height: number };
    try {
      res = await runWorkerCompression(file, maxEdge, maybeAlpha);
    } catch {
      res = await runMainThreadCompression(file, maxEdge, maybeAlpha);
    }

    const outExt = res.mime === "image/png" ? "png" : "webp";
    const outName = replaceExtension(filename, outExt);
    const outFile =
      typeof File !== "undefined" ? new File([res.blob], outName, { type: res.mime }) : res.blob;
    return { file: outFile, filename: outName, compressed: true };
  } catch (err) {
    if (file.size <= SERVER_TRANSFER_MAX_BYTES) {
      return { file, filename, compressed: false };
    }
    const detail = err instanceof Error ? err.message : "Browser could not optimize this file.";
    throw new Error(
      `${detail} Original file exceeds the 8 MB upload transfer limit — please convert to JPG/PNG/WebP or resize it.`
    );
  }
}
