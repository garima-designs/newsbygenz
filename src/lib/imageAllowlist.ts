export const ALLOWED_LOCAL_IMAGE_PREFIXES = [
  "/brand/",
  "/about/",
  "/uploads/",
  "/images/",
] as const;

export const ALLOWED_REMOTE_IMAGE_HOSTS = [
  "res.cloudinary.com",
  "i.ytimg.com",
  "img.youtube.com",
] as const;

export const ALLOWED_REMOTE_HOST_SUFFIXES = [
  ".public.blob.vercel-storage.com",
  ".blob.vercel-storage.com",
  ".r2.dev",
] as const;

export function isAllowedLocalImagePath(src: string): boolean {
  const clean = src.trim();
  if (!clean.startsWith("/") || clean.startsWith("//")) return false;
  const pathname = clean.split(/[?#]/)[0] ?? "";
  return ALLOWED_LOCAL_IMAGE_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

export function isAllowedRemoteImageUrl(src: string): boolean {
  const clean = src.trim();
  let parsed: URL;
  try {
    parsed = new URL(clean);
  } catch {
    return false;
  }
  if (parsed.protocol !== "https:") return false;
  const host = parsed.hostname.toLowerCase();
  if (ALLOWED_REMOTE_IMAGE_HOSTS.some((allowed) => host === allowed)) return true;
  return ALLOWED_REMOTE_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix));
}

export function isAllowedImageSrc(src?: string | null): src is string {
  const clean = typeof src === "string" ? src.trim() : "";
  if (!clean) return false;
  if (clean.startsWith("data:image/")) return true;
  if (/^https?:\/\//i.test(clean)) return isAllowedRemoteImageUrl(clean);
  if (clean.startsWith("/")) return isAllowedLocalImagePath(clean);
  return false;
}
