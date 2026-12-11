"use client";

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

const SUPPORTED_UPLOAD_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
  "image/gif",
]);
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const MAX_GIF_UPLOAD_BYTES = 3 * 1024 * 1024;

export function validateClientImageFile(file: File | Blob): string | null {
  if (file.size === 0) {
    return "The selected file is empty.";
  }
  const type = file.type;
  if (type && !SUPPORTED_UPLOAD_TYPES.has(type)) {
    return "Wrong file type. Please upload a JPG, PNG, WebP, AVIF, or GIF image.";
  }
  if (type === "image/gif" && file.size > MAX_GIF_UPLOAD_BYTES) {
    return "GIF file is too large (max 3 MB).";
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return "File is too large. Maximum allowed image size is 10 MB.";
  }
  return null;
}

/**
 * Upload an image file from the user's computer using XHR so upload progress (0-100%)
 * can be surfaced cleanly while persisting a Media record immediately.
 */
export function uploadImageFileWithProgress(
  file: File | Blob,
  alt: string,
  onProgress?: (percent: number) => void,
  options?: {
    kind?: "cover" | "body" | "avatar" | "general";
    filename?: string;
    caption?: string;
    credit?: string;
  }
): Promise<UploadedMediaAsset> {
  const precheckError = validateClientImageFile(file);
  if (precheckError) {
    return Promise.reject(new Error(precheckError));
  }

  return new Promise((resolve, reject) => {
    const formData = new FormData();
    const fallbackName =
      options?.filename || (file instanceof File ? file.name : "cropped-image.webp");
    if (file instanceof File) {
      formData.append("file", file);
    } else {
      formData.append("file", file, fallbackName);
    }
    formData.append("alt", alt || fallbackName.replace(/\.[^.]+$/, ""));
    if (options?.kind) formData.append("kind", options.kind);
    if (options?.caption) formData.append("caption", options.caption);
    if (options?.credit) formData.append("credit", options.credit);

    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/admin/media");
    xhr.withCredentials = true;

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
          reject(new Error(json.error || `Upload failed (${xhr.status})`));
        }
      } catch {
        reject(new Error("Invalid server response during image upload."));
      }
    });

    xhr.addEventListener("error", () => reject(new Error("Network error while uploading image.")));
    xhr.send(formData);
  });
}
