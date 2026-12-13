export const ALLOWED_LOCAL_IMAGE_PREFIXES = ["/brand/", "/about/", "/uploads/"] as const;

export function isAllowedLocalImagePath(src: string): boolean {
  const clean = src.trim();
  if (!clean.startsWith("/") || clean.startsWith("//")) return false;
  const pathname = clean.split(/[?#]/)[0] ?? "";
  return ALLOWED_LOCAL_IMAGE_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

export function isAllowedImageSrc(src?: string | null): src is string {
  const clean = typeof src === "string" ? src.trim() : "";
  if (!clean) return false;
  if (clean.startsWith("data:image/")) return true;
  if (/^https?:\/\//i.test(clean)) return true;
  if (clean.startsWith("/")) return isAllowedLocalImagePath(clean);
  return false;
}
