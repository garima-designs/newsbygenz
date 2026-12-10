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
}

/**
 * Upload an image file from the user's computer using XHR so upload progress (0-100%)
 * can be surfaced in the Tiptap editor while persisting cleanly into the Media Library.
 */
export function uploadImageFileWithProgress(
  file: File | Blob,
  alt: string,
  onProgress?: (percent: number) => void,
  options?: { kind?: "cover" | "body" | "avatar"; filename?: string }
): Promise<UploadedMediaAsset> {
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
    if (options?.kind) {
      formData.append("kind", options.kind);
    }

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
