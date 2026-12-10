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
