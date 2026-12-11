/** Converts arbitrary titles/labels into clean lowercase kebab slugs. */
export function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/['’`]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 96);
}

/** Strips HTML tags and normalizes whitespace into plain text for metrics & excerpts. */
export function stripHtmlToText(html: string): string {
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Calculates editorial reading time (~200 WPM English, ~160 WPM Devanagari Hindi), clamped >= 1 min. */
export function computeReadTimeMinutes(
  bodyInput: string | readonly string[],
  lang: "en" | "hi" = "en"
): number {
  const combined = Array.isArray(bodyInput) ? bodyInput.join(" ") : String(bodyInput);
  const text = stripHtmlToText(combined);
  if (!text) return 1;
  const words = text.split(/\s+/).filter(Boolean).length;
  const wpm = lang === "hi" ? 160 : 200;
  return Math.max(1, Math.ceil(words / wpm));
}

/** Extracts plain paragraphs from HTML strings or array-based legacy mock bodies. */
export function normalizeBodyToParagraphs(body: string | readonly string[]): string[] {
  if (Array.isArray(body)) {
    return body.map((p) => stripHtmlToText(p)).filter(Boolean);
  }
  return String(body)
    .split(/<\/p>|<br\s*\/?>|\n+/)
    .map((chunk) => stripHtmlToText(chunk))
    .filter(Boolean);
}

const IST_OFFSET_MS = 330 * 60 * 1000;

/** Converts a UTC ISO/Date into Asia/Kolkata (IST) `YYYY-MM-DD`, `HH:mm`, and `YYYY-MM-DDTHH:mm`. */
export function utcToIstDateAndTime(input?: string | Date | null): {
  date: string;
  time: string;
  combined: string;
} {
  if (!input) return { date: "", time: "", combined: "" };
  const dt = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(dt.getTime())) return { date: "", time: "", combined: "" };
  const istShifted = new Date(dt.getTime() + IST_OFFSET_MS);
  const iso = istShifted.toISOString();
  const date = iso.slice(0, 10);
  const time = iso.slice(11, 16);
  return { date, time, combined: `${date}T${time}` };
}

/** Converts an Asia/Kolkata (IST) date + time (`YYYY-MM-DD`, `HH:mm` or `YYYY-MM-DDTHH:mm`) to a UTC ISO string. */
export function istDateTimeToUtcIso(dateOrCombined: string, timeStr?: string): string | null {
  const clean = dateOrCombined.trim();
  if (!clean) return null;

  let datePart = clean;
  let timePart = (timeStr || "00:00").trim();
  if (clean.includes("T")) {
    const [d, t] = clean.split("T");
    datePart = d;
    timePart = t?.slice(0, 5) || timePart;
  }

  const mDate = datePart.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const mTime = timePart.match(/^(\d{2}):(\d{2})$/);
  if (!mDate || !mTime) return null;

  const [, y, mo, d] = mDate;
  const [, h, mi] = mTime;
  const utcMs =
    Date.UTC(Number(y), Number(mo) - 1, Number(d), Number(h), Number(mi), 0) - IST_OFFSET_MS;
  const out = new Date(utcMs);
  return Number.isNaN(out.getTime()) ? null : out.toISOString();
}

/** Formats a UTC date clearly for editors in Asia/Kolkata (IST). */
export function formatIstDisplay(input?: string | Date | null): string {
  if (!input) return "—";
  const dt = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(dt.getTime())) return "—";
  return (
    dt.toLocaleString("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    }) + " IST"
  );
}

const FILENAME_ALT_PATTERNS = [
  /^whatsapp\s+image\b/i,
  /^(img|dsc|pxl|mvimg|vid|dji|gopro|cam|photo|image|pic|file)[_\s-]?\d+/i,
  /^screenshot[\s_-]?\d*/i,
  /^cropped-image$/i,
  /^unnamed(\.\w+)?$/i,
  /\.(jpe?g|png|webp|avif|gif|heic|heif|bmp|tiff?)$/i,
  /^e2e[-_](cover|body|avatar)/i,
];

/** Returns true if an alt string looks like an uploaded camera/messenger filename rather than real description. */
export function looksLikeFilenameAlt(value?: string | null): boolean {
  const clean = (value ?? "").trim();
  if (!clean) return false;
  if (FILENAME_ALT_PATTERNS.some((rx) => rx.test(clean))) return true;
  // Detect stripped kebab hashes like "sample-upload" or "whatsapp-image-2026-12-03" when purely technical
  if (/^\d{4}[-_]\d{2}[-_]\d{2}[-_\s]+at[-_\s]+\d+/i.test(clean)) return true;
  return false;
}

/**
 * Derives accessible image alt text:
 * 1) Meaningful caption (markup stripped, <= 125 chars)
 * 2) Meaningful article headline in active language (<= 125 chars)
 * 3) Meaningful non-filename fallback (never uses uploaded filenames)
 */
export function deriveImageAltText(input: {
  caption?: string | null;
  headline?: string | null;
  fallback?: string | null;
  maxLength?: number;
}): string {
  const limit = input.maxLength ?? 125;
  const trimClean = (raw?: string | null): string => {
    if (!raw) return "";
    const text = stripHtmlToText(raw);
    if (!text || looksLikeFilenameAlt(text)) return "";
    if (text.length <= limit) return text;
    const sliced = text.slice(0, limit).trim();
    const lastSpace = sliced.lastIndexOf(" ");
    return (lastSpace > Math.floor(limit * 0.6) ? sliced.slice(0, lastSpace) : sliced).trim();
  };

  return (
    trimClean(input.caption) ||
    trimClean(input.headline) ||
    trimClean(input.fallback) ||
    "Editorial photograph"
  );
}
