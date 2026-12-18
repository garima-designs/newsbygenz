import { HTMLElement, NodeType, parse, TextNode } from "node-html-parser";
import { deriveImageAltText } from "@/lib/editorial";
import type { TranslationLocale, TranslationProvider } from "./types";

const BUILTIN_BRAND_TERMS = ["Khabar By GenZ", "खबर बाय जेनजी", "GenZ", "Khabar"];

const SKIP_ELEMENT_TAGS = new Set([
  "SCRIPT",
  "STYLE",
  "IFRAME",
  "CODE",
  "PRE",
  "KBD",
  "SAMP",
  "VAR",
  "SVG",
  "MATH",
  "NOSCRIPT",
  "TEMPLATE",
  "AUDIO",
  "VIDEO",
  "SOURCE",
  "TRACK",
]);

function escapeHtmlChars(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/gi, " ")
    .replace(/&#(\d+);/g, (_m, dec) => {
      const code = Number.parseInt(dec, 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : _m;
    })
    .replace(/&amp;/g, "&");
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function isEmbedOrProtectedElement(el: HTMLElement): boolean {
  const tag = el.tagName?.toUpperCase();
  if (!tag) return false;
  if (SKIP_ELEMENT_TAGS.has(tag)) return true;

  const blockKind = (el.getAttribute("data-kbg-block") || "").toLowerCase();
  if (
    blockKind === "read-also" ||
    blockKind === "related-article" ||
    el.getAttribute("data-embed-provider") ||
    el.getAttribute("data-youtube-video") !== undefined ||
    el.getAttribute("translate") === "no"
  ) {
    return true;
  }

  const cls = (el.getAttribute("class") || "").toLowerCase();
  if (
    cls.includes("notranslate") ||
    cls.includes("twitter-tweet") ||
    cls.includes("instagram-media") ||
    cls.includes("tiktok-embed") ||
    cls.includes("reddit-embed") ||
    cls.includes("fb-post")
  ) {
    return true;
  }

  return false;
}

function buildProtectedRegex(glossary: string[]): RegExp {
  const uniqueTerms = Array.from(
    new Set([...BUILTIN_BRAND_TERMS, ...glossary].map((t) => t.trim()).filter((t) => t.length >= 2))
  ).sort((a, b) => b.length - a.length);

  const termPatterns = uniqueTerms.map((term) => {
    const escaped = escapeRegExp(term);
    // Word boundary guard for pure ASCII terms so substrings inside unrelated words aren't matched.
    return /^[A-Za-z0-9\s._-]+$/.test(term) ? `(?<![A-Za-z0-9])${escaped}(?![A-Za-z0-9])` : escaped;
  });

  const parts = [
    // URLs in plain text
    "https?:\\/\\/[^\\s<>\"']+",
    "www\\.[^\\s<>\"']+",
    // Social handles like @username
    "(?<![A-Za-z0-9_])@[A-Za-z0-9_]{2,32}",
    ...termPatterns,
  ];
  return new RegExp(`(${parts.join("|")})`, "g");
}

export function wrapProtectedTermsForHtmlTranslation(text: string, glossary: string[]): string {
  if (!text) return "";
  const rx = buildProtectedRegex(glossary);
  let out = "";
  let lastIndex = 0;

  for (const match of text.matchAll(rx)) {
    const idx = match.index ?? 0;
    if (idx > lastIndex) {
      out += escapeHtmlChars(text.slice(lastIndex, idx));
    }
    const matched = match[0];
    out += `<span class="notranslate" translate="no">${escapeHtmlChars(matched)}</span>`;
    lastIndex = idx + matched.length;
  }

  if (lastIndex < text.length) {
    out += escapeHtmlChars(text.slice(lastIndex));
  }
  return out;
}

export function unwrapProtectedTermsFromHtmlTranslation(translatedHtml: string): string {
  const withoutSpans = translatedHtml.replace(
    /<span\b[^>]*class=["'][^"']*notranslate[^"']*["'][^>]*>([\s\S]*?)<\/span>/gi,
    "$1"
  );
  return decodeHtmlEntities(withoutSpans);
}

export function protectTermsWithPlaceholders(
  text: string,
  glossary: string[]
): { masked: string; tokens: string[] } {
  if (!text) return { masked: "", tokens: [] };
  const rx = buildProtectedRegex(glossary);
  const tokens: string[] = [];
  const masked = text.replace(rx, (matched) => {
    const idx = tokens.length;
    tokens.push(matched);
    return `[[KBG${idx}]]`;
  });
  return { masked, tokens };
}

export function restorePlaceholders(translatedText: string, tokens: string[]): string {
  if (!translatedText || tokens.length === 0) return translatedText;
  return translatedText.replace(/\[\s*\[\s*KBG\s*_?\s*(\d+)\s*\]\s*\]/gi, (full, idxStr) => {
    const idx = Number.parseInt(idxStr, 10);
    return idx >= 0 && idx < tokens.length ? tokens[idx]! : full;
  });
}

/** Translates plain-text strings safely while preserving brand names, URLs, handles, and configured glossary entries. */
export async function translateTextFieldsSafely(
  texts: string[],
  options: {
    provider: TranslationProvider;
    source: TranslationLocale;
    target: TranslationLocale;
    glossary: string[];
  }
): Promise<{ translations: string[]; characters: number }> {
  if (texts.length === 0 || !options.provider.isConfigured()) {
    return { translations: [...texts], characters: 0 };
  }

  const useHtmlSpans = options.provider.supportsHtmlFormat !== false;
  const activeIndices: number[] = [];
  const wrappedPayload: string[] = [];
  const tokenLists: string[][] = [];

  for (let i = 0; i < texts.length; i += 1) {
    const item = texts[i] ?? "";
    if (!item.trim()) continue;
    activeIndices.push(i);
    if (useHtmlSpans) {
      wrappedPayload.push(wrapProtectedTermsForHtmlTranslation(item, options.glossary));
      tokenLists.push([]);
    } else {
      const { masked, tokens } = protectTermsWithPlaceholders(item, options.glossary);
      wrappedPayload.push(masked);
      tokenLists.push(tokens);
    }
  }

  if (wrappedPayload.length === 0) {
    return { translations: [...texts], characters: 0 };
  }

  const res = await options.provider.translateBatch(wrappedPayload, {
    source: options.source,
    target: options.target,
    format: useHtmlSpans ? "html" : "text",
  });

  const out = [...texts];
  for (let idx = 0; idx < activeIndices.length; idx += 1) {
    const targetIdx = activeIndices[idx]!;
    const rawTranslated = res.translations[idx] ?? wrappedPayload[idx]!;
    out[targetIdx] = useHtmlSpans
      ? unwrapProtectedTermsFromHtmlTranslation(rawTranslated)
      : restorePlaceholders(rawTranslated, tokenLists[idx] ?? []);
  }

  return { translations: out, characters: res.characters };
}

function shouldTranslateTextContent(trimmedCore: string): boolean {
  if (!trimmedCore) return false;
  // Pure numbers / dates / symbols with no letters stay verbatim
  if (/^[\d\s.,:%+\-–—/()[\]#@!?₹$€£]+$/.test(trimmedCore)) {
    return false;
  }
  // Standalone URL or handle without prose
  if (/^(https?:\/\/\S+|www\.\S+|@[A-Za-z0-9_.-]+)$/i.test(trimmedCore)) {
    return false;
  }
  return true;
}

interface TextSlot {
  node: TextNode;
  leading: string;
  core: string;
  trailing: string;
}

function collectTranslatableTextSlots(root: HTMLElement): TextSlot[] {
  const slots: TextSlot[] = [];

  function walk(el: HTMLElement) {
    if (isEmbedOrProtectedElement(el)) return;
    for (const child of el.childNodes) {
      if (child.nodeType === NodeType.TEXT_NODE) {
        const textNode = child as TextNode;
        const decoded = decodeHtmlEntities(textNode.rawText || "");
        const m = decoded.match(/^(\s*)([\s\S]*?)(\s*)$/);
        if (!m) continue;
        const [, leading, core, trailing] = m;
        if (core && shouldTranslateTextContent(core)) {
          slots.push({ node: textNode, leading, core, trailing });
        }
      } else if (child.nodeType === NodeType.ELEMENT_NODE) {
        walk(child as HTMLElement);
      }
    }
  }

  walk(root);
  return slots;
}

/**
 * Parses Tiptap/HTML body with `node-html-parser`, translates only prose text nodes
 * in batches (preserving tags, attrs, hrefs, src, ids, embeds, code blocks, and glossary),
 * and returns the re-serialized HTML cleanly.
 */
export async function translateHtmlDocumentSafely(
  html: string,
  options: {
    provider: TranslationProvider;
    source: TranslationLocale;
    target: TranslationLocale;
    glossary: string[];
    headlineFallback?: string;
  }
): Promise<{ html: string; characters: number }> {
  if (!html?.trim()) {
    return { html: "", characters: 0 };
  }
  if (!options.provider.isConfigured()) {
    return { html, characters: 0 };
  }

  const root = parse(html, { comment: false });
  const slots = collectTranslatableTextSlots(root);
  if (slots.length === 0) {
    return { html: root.toString(), characters: 0 };
  }

  const cores = slots.map((s) => s.core);
  const translated = await translateTextFieldsSafely(cores, {
    provider: options.provider,
    source: options.source,
    target: options.target,
    glossary: options.glossary,
  });

  for (let i = 0; i < slots.length; i += 1) {
    const slot = slots[i]!;
    const nextCore = translated.translations[i] ?? slot.core;
    slot.node.rawText = `${slot.leading}${escapeHtmlChars(nextCore)}${slot.trailing}`;
  }

  // Update figure image alts from their newly translated figcaption text without altering src/attrs
  for (const figure of root.querySelectorAll("figure")) {
    const captionEl = figure.querySelector("figcaption");
    const imgEl = figure.querySelector("img");
    if (captionEl && imgEl) {
      const captionText = decodeHtmlEntities(captionEl.text || "").trim();
      if (captionText) {
        imgEl.setAttribute(
          "alt",
          deriveImageAltText({
            caption: captionText,
            headline: options.headlineFallback,
          })
        );
      }
    }
  }

  return {
    html: root.toString(),
    characters: translated.characters,
  };
}
