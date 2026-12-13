import type { ReactNode } from "react";

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Splits plain text around search query tokens and highlights matches safely
 * without HTML string injection. Works for both Latin and Devanagari scripts.
 */
export function renderHighlightedText(text: string, rawQuery?: string): ReactNode {
  const query = rawQuery?.trim();
  if (!query || !text) return text;

  const tokens = Array.from(
    new Set(
      query
        .split(/\s+/)
        .map((t) => t.trim())
        .filter((t) => t.length >= 2)
    )
  ).sort((a, b) => b.length - a.length);

  if (tokens.length === 0) return text;

  const pattern = new RegExp(`(${tokens.map(escapeRegex).join("|")})`, "gi");
  const lowerSet = new Set(tokens.map((t) => t.toLowerCase()));
  const parts = text.split(pattern);

  if (parts.length === 1) return text;

  return parts.map((part, index) => {
    if (!part) return null;
    if (lowerSet.has(part.toLowerCase())) {
      return (
        <mark
          key={`${index}-${part}`}
          className="rounded-[4px] bg-brand-red/15 px-0.5 font-semibold text-brand-red dark:bg-brand-red/25"
        >
          {part}
        </mark>
      );
    }
    return part;
  });
}
