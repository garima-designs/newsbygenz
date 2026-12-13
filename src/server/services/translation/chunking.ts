export const MAX_TRANSLATE_CHUNK_CHARS = 4500;

/**
 * Splits a single long string into segments no longer than `maxChars`,
 * preferring paragraph HTML boundaries, blank lines, sentence endings, and spaces.
 */
export function splitLongTextAtParagraphs(
  input: string,
  maxChars: number = MAX_TRANSLATE_CHUNK_CHARS
): string[] {
  if (!input) return [];
  if (input.length <= maxChars) return [input];

  const segments: string[] = [];
  let cursor = 0;

  while (cursor < input.length) {
    if (cursor + maxChars >= input.length) {
      segments.push(input.slice(cursor));
      break;
    }

    const sliceEnd = cursor + maxChars;
    const windowText = input.slice(cursor, sliceEnd);

    // Prefer clean paragraph or block boundary within the back half of the window.
    const minBreakOffset = Math.floor(maxChars * 0.35);
    const boundaryCandidates: number[] = [];

    for (const marker of [
      "</p>",
      "</div>",
      "</li>",
      "</blockquote>",
      "<br>",
      "<br/>",
      "\n\n",
      "\n",
    ]) {
      const idx = windowText.lastIndexOf(marker);
      if (idx >= minBreakOffset) {
        boundaryCandidates.push(idx + marker.length);
      }
    }

    let splitOffset = boundaryCandidates.length > 0 ? Math.max(...boundaryCandidates) : -1;

    if (splitOffset < minBreakOffset) {
      const sentenceIdx = Math.max(
        windowText.lastIndexOf(". "),
        windowText.lastIndexOf("। "),
        windowText.lastIndexOf("? "),
        windowText.lastIndexOf("! ")
      );
      if (sentenceIdx >= minBreakOffset) {
        splitOffset = sentenceIdx + 2;
      }
    }

    if (splitOffset < minBreakOffset) {
      const spaceIdx = windowText.lastIndexOf(" ");
      if (spaceIdx >= minBreakOffset) {
        splitOffset = spaceIdx + 1;
      }
    }

    if (splitOffset <= 0) {
      splitOffset = maxChars;
    }

    segments.push(input.slice(cursor, cursor + splitOffset));
    cursor += splitOffset;
  }

  return segments;
}

/**
 * Groups items into request batches whose combined character count stays under `maxBatchChars`.
 * Items longer than `maxBatchChars` are split into sub-chunks and reassembled seamlessly after translation.
 */
export interface SplitMappingEntry {
  originalIndex: number;
  partsCount: number;
}

export function prepareChunkedItems(
  items: string[],
  maxChunkChars: number = MAX_TRANSLATE_CHUNK_CHARS
): {
  chunks: string[];
  mapping: SplitMappingEntry[];
} {
  const chunks: string[] = [];
  const mapping: SplitMappingEntry[] = [];

  for (let i = 0; i < items.length; i += 1) {
    const raw = items[i] ?? "";
    if (!raw.trim()) {
      mapping.push({ originalIndex: i, partsCount: 0 });
      continue;
    }
    const parts = splitLongTextAtParagraphs(raw, maxChunkChars);
    for (const part of parts) {
      chunks.push(part);
    }
    mapping.push({ originalIndex: i, partsCount: parts.length });
  }

  return { chunks, mapping };
}

export function groupChunksIntoBatches(
  chunks: string[],
  maxBatchChars: number = MAX_TRANSLATE_CHUNK_CHARS
): string[][] {
  const batches: string[][] = [];
  let current: string[] = [];
  let currentChars = 0;

  for (const chunk of chunks) {
    if (current.length > 0 && currentChars + chunk.length > maxBatchChars) {
      batches.push(current);
      current = [];
      currentChars = 0;
    }
    current.push(chunk);
    currentChars += chunk.length;
  }

  if (current.length > 0) {
    batches.push(current);
  }
  return batches;
}

export function reassembleChunkedItems(
  originals: string[],
  translatedChunks: string[],
  mapping: SplitMappingEntry[]
): string[] {
  const output: string[] = new Array(originals.length);
  let cursor = 0;

  for (const entry of mapping) {
    if (entry.partsCount === 0) {
      output[entry.originalIndex] = originals[entry.originalIndex] ?? "";
      continue;
    }
    const parts = translatedChunks.slice(cursor, cursor + entry.partsCount);
    cursor += entry.partsCount;
    output[entry.originalIndex] = parts.join("");
  }

  return output;
}
