"use client";

import { deriveImageAltText } from "@/lib/editorial";
import {
  compressImageForUpload,
  MAX_RAW_UPLOAD_BYTES,
  resolveImageMime,
  SUPPORTED_IMAGE_MIME_TYPES,
  type CompressImageKind,
} from "./imageCompress";

export interface UploadedMediaAsset {
  id: string;
  url: string;
  avifUrl?: string;
  thumbUrl?: string;
  alt?: string;
  width?: number;
  height?: number;
  blurDataURL?: string;
  filename: string;
  deduplicated?: boolean;
}

export function validateClientImageFile(file: File | Blob): string | null {
  if (file.size === 0) {
    return "The selected file is empty.";
  }
  const type = resolveImageMime(file);
  if (type && !SUPPORTED_IMAGE_MIME_TYPES.has(type)) {
    return "Wrong file type. Please upload a JPG, PNG, WebP, AVIF, HEIC, or GIF image.";
  }
  if (!type) {
    return "Wrong file type. Please upload a JPG, PNG, WebP, AVIF, HEIC, or GIF image.";
  }
  if (file.size > MAX_RAW_UPLOAD_BYTES) {
    return "File exceeds the 40 MB raw upload limit.";
  }
  return null;
}

/**
 * Optimizes an image client-side (< 2 MB WebP or transparent PNG), then uploads via XHR
 * so "Optimizing image..." and upload progress (0-100%) surface cleanly with immediate Media sync.
 */
export async function uploadImageFileWithProgress(
  file: File | Blob,
  alt: string,
  onProgress?: (percent: number) => void,
  options?: {
    kind?: CompressImageKind;
    filename?: string;
    caption?: string;
    credit?: string;
    onStage?: (stage: "optimizing" | "uploading") => void;
  }
): Promise<UploadedMediaAsset> {
  const precheckError = validateClientImageFile(file);
  if (precheckError) {
    return Promise.reject(new Error(precheckError));
  }

  options?.onStage?.("optimizing");
  const prepared = await compressImageForUpload(
    file,
    options?.kind ?? "general",
    options?.filename || "cropped-image.webp"
  );

  options?.onStage?.("uploading");
  return new Promise((resolve, reject) => {
    const formData = new FormData();
    const uploadName = prepared.filename;
    if (prepared.file instanceof File) {
      formData.append("file", prepared.file);
    } else {
      formData.append("file", prepared.file, uploadName);
    }

    const resolvedAlt = deriveImageAltText({
      caption: options?.caption,
      headline: alt,
      fallback: "",
    });
    if (resolvedAlt && resolvedAlt !== "Editorial photograph") {
      formData.append("alt", resolvedAlt);
    }

    if (options?.kind) formData.append("kind", options.kind);
    if (options?.caption) formData.append("caption", options.caption);
    if (options?.credit) formData.append("credit", options.credit);

    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/admin/media");
    xhr.withCredentials = true;
    xhr.timeout = 60_000;

    xhr.upload.addEventListener("progress", (evt) => {
      if (evt.lengthComputable && onProgress) {
        onProgress(Math.round((evt.loaded / evt.total) * 100));
      }
    });

    xhr.addEventListener("load", () => {
      try {
        const json = JSON.parse(xhr.responseText || "{}");
        if (xhr.status >= 200 && xhr.status < 300 && json.url) {
          if (typeof window !== "undefined") {
            window.dispatchEvent(new CustomEvent("kbg:media-uploaded", { detail: json }));
          }
          resolve(json as UploadedMediaAsset);
        } else {
          if (xhr.status === 401) {
            reject(new Error("Your session expired. Sign in again and retry the upload."));
            return;
          }
          if (xhr.status === 413) {
            reject(new Error("Image payload exceeded the server request size limit."));
            return;
          }
          reject(new Error(json.error || `Upload failed (${xhr.status}).`));
        }
      } catch {
        reject(
          new Error(`Server returned an unexpected response (${xhr.status}) while uploading.`)
        );
      }
    });

    xhr.addEventListener("timeout", () =>
      reject(new Error("Upload timed out. Check your connection and retry."))
    );
    xhr.addEventListener("abort", () => reject(new Error("Upload was cancelled.")));
    xhr.addEventListener("error", () => reject(new Error("Network error while uploading image.")));
    xhr.send(formData);
  });
}
