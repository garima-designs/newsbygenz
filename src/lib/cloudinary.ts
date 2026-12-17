import type { ImageLoaderProps } from "next/image";

/**
 * Fixed delivery widths keep derived Cloudinary assets bounded while matching mobile/tablet/desktop viewports.
 */
export const CLOUDINARY_WIDTHS = [320, 480, 640, 800, 960, 1280, 1600] as const;

const CLOUDINARY_UPLOAD_MARKER = "/image/upload/";

export function snapCloudinaryWidth(requestedWidth: number): number {
  const safeWidth = Number.isFinite(requestedWidth) && requestedWidth > 0 ? requestedWidth : 1280;
  for (const w of CLOUDINARY_WIDTHS) {
    if (safeWidth <= w) return w;
  }
  return CLOUDINARY_WIDTHS[CLOUDINARY_WIDTHS.length - 1];
}

export function isCloudinaryUrl(url: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return (
      parsed.hostname === "res.cloudinary.com" && parsed.pathname.includes(CLOUDINARY_UPLOAD_MARKER)
    );
  } catch {
    return false;
  }
}

function applyCloudinaryTransform(url: string, transform: string): string {
  if (!isCloudinaryUrl(url)) return url;
  const idx = url.indexOf(CLOUDINARY_UPLOAD_MARKER);
  if (idx === -1) return url;

  const prefix = url.slice(0, idx + CLOUDINARY_UPLOAD_MARKER.length);
  const rest = url.slice(idx + CLOUDINARY_UPLOAD_MARKER.length);
  const segments = rest.split("/");
  const firstSegment = segments[0] ?? "";
  // Strip an existing transformation block (e.g., "f_auto,q_auto,c_limit,w_960") if present
  const looksLikeTransform =
    Boolean(firstSegment) &&
    !/^v\d+$/.test(firstSegment) &&
    /^(?:[a-z]{1,4}_[^/,]+)(?:,[a-z]{1,4}_[^/,]+)*$/i.test(firstSegment);

  const cleanRest = looksLikeTransform ? segments.slice(1).join("/") : rest;
  return `${prefix}${transform}/${cleanRest}`;
}

export function buildCloudinaryUrl(url: string, requestedWidth: number): string {
  const snapped = snapCloudinaryWidth(requestedWidth);
  return applyCloudinaryTransform(url, `f_auto,q_auto,c_limit,w_${snapped}`);
}

export function cloudinaryImageLoader({ src, width }: ImageLoaderProps): string {
  if (isCloudinaryUrl(src)) {
    return buildCloudinaryUrl(src, width);
  }
  return src;
}

/**
 * Generates an OpenGraph 1200x630 transformation URL on-the-fly from a Cloudinary asset
 * without uploading a separate stored derivative file.
 */
export function getCloudinaryOgUrl(url: string): string {
  return applyCloudinaryTransform(url, "w_1200,h_630,c_fill,g_auto,f_auto,q_auto");
}
