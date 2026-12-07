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

/** Calculates editorial reading time at ~200 words/min, clamped cleanly >= 1 min. */
export function computeReadTimeMinutes(bodyInput: string | readonly string[]): number {
  const combined = Array.isArray(bodyInput) ? bodyInput.join(" ") : String(bodyInput);
  const text = stripHtmlToText(combined);
  if (!text) return 1;
  const words = text.split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 200));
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
