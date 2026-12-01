export interface TitleSegment {
  text: string;
  isHighlight: boolean;
}

export function formatReadTime(minutes: number): string {
  const safeMinutes = Math.max(1, Math.round(minutes));
  return `${safeMinutes} MIN READ`;
}

export function formatPublishedDate(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return new Intl.DateTimeFormat("en-IN", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(date);
}

/**
 * Splits `title` around the first case-insensitive match of `highlight`
 * so React can render the highlighted word in italic brand red without
 * using `dangerouslySetInnerHTML`.
 */
export function splitTitleForHighlight(title: string, highlight?: string): TitleSegment[] {
  const trimmedHighlight = highlight?.trim();
  if (!trimmedHighlight) {
    return title ? [{ text: title, isHighlight: false }] : [];
  }

  const lowerTitle = title.toLowerCase();
  const lowerHighlight = trimmedHighlight.toLowerCase();
  const matchIndex = lowerTitle.indexOf(lowerHighlight);

  if (matchIndex === -1) {
    return title ? [{ text: title, isHighlight: false }] : [];
  }

  const before = title.slice(0, matchIndex);
  const matched = title.slice(matchIndex, matchIndex + trimmedHighlight.length);
  const after = title.slice(matchIndex + trimmedHighlight.length);

  const segments: TitleSegment[] = [];
  if (before) segments.push({ text: before, isHighlight: false });
  segments.push({ text: matched, isHighlight: true });
  if (after) segments.push({ text: after, isHighlight: false });

  return segments;
}
