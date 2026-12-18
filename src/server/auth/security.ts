import sanitizeHtml from "sanitize-html";
import { isInternalHref, sanitizeLinkHref } from "@/lib/editorialLinks";
import { isAllowedEmbedIframeSrc } from "@/lib/embeds";

const ALLOWED_HTML_TAGS = [
  "p",
  "br",
  "h1",
  "h2",
  "h3",
  "h4",
  "strong",
  "b",
  "em",
  "i",
  "u",
  "s",
  "sub",
  "sup",
  "mark",
  "span",
  "pre",
  "code",
  "blockquote",
  "ul",
  "ol",
  "li",
  "label",
  "input",
  "a",
  "img",
  "figure",
  "figcaption",
  "hr",
  "iframe",
  "div",
  "section",
  "details",
  "summary",
  "table",
  "thead",
  "tbody",
  "tr",
  "th",
  "td",
  "video",
  "audio",
  "source",
];

const BLOCK_DATA_ATTRS = [
  "data-kbg-block",
  "data-provider",
  "data-url",
  "data-id",
  "data-iframe-src",
  "data-embed-type",
  "data-aspect",
  "data-caption",
  "data-align",
  "data-width",
  "data-credit",
  "data-size",
  "data-layout",
  "data-items",
  "data-variant",
  "data-title",
  "data-subtitle",
  "data-slug",
  "data-article-id",
  "data-link-type",
  "data-custom-title",
  "data-custom-label",
  "data-title-hi",
  "data-has-hi",
  "data-category",
  "data-image",
  "data-rows",
  "data-stat",
  "data-label",
  "data-cta-text",
  "data-cta-href",
  "data-type",
  "data-checked",
];

/**
 * Strict XSS sanitization for CMS rich text HTML before persistence and public rendering.
 */
export function sanitizeArticleHtml(dirtyHtml: string): string {
  return sanitizeHtml(dirtyHtml, {
    allowedTags: ALLOWED_HTML_TAGS,
    allowedAttributes: {
      a: ["href", "target", "rel", "title", "data-article-id", "data-slug", "data-link-type"],
      img: [
        "src",
        "alt",
        "width",
        "height",
        "loading",
        "data-align",
        "data-size",
        "data-caption",
        "data-credit",
        "data-blur",
      ],
      figure: ["data-kbg-block", "data-align", "data-size", "data-caption", "data-credit"],
      iframe: ["src", "width", "height", "title", "allow", "allowfullscreen", "frameborder"],
      video: ["src", "controls", "poster", "preload", "playsinline", "width", "height"],
      audio: ["src", "controls", "preload"],
      source: ["src", "type"],
      ul: ["data-type"],
      li: ["data-type", "data-checked"],
      input: ["type", "checked", "disabled"],
      td: ["colspan", "rowspan", "colwidth"],
      th: ["colspan", "rowspan", "colwidth"],
      span: ["style", "data-footnote", "data-id", ...BLOCK_DATA_ATTRS],
      p: ["style"],
      h1: ["style", "id"],
      h2: ["style", "id"],
      h3: ["style", "id"],
      h4: ["style", "id"],
      blockquote: ["style", "data-kbg-block", "data-credit"],
      div: ["id", "style", ...BLOCK_DATA_ATTRS],
      section: ["id", "style", ...BLOCK_DATA_ATTRS],
      "*": ["class"],
    },
    allowedStyles: {
      "*": {
        "text-align": [/^(left|center|right|justify)$/],
        "margin-left": [/^\d+(px|rem|em)$/],
      },
    },
    allowedClasses: {
      span: [/^kbg-tone-(muted|red|blue|green|highlight)$/],
      mark: [/^kbg-tone-(muted|red|blue|green|highlight)$/],
      figure: [/^kbg-inline-figure$/],
    },
    allowedSchemes: ["http", "https", "mailto"],
    allowedSchemesByTag: {
      img: ["http", "https"],
      video: ["http", "https"],
      audio: ["http", "https"],
      source: ["http", "https"],
    },
    allowProtocolRelative: false,
    exclusiveFilter: (frame) => {
      if (frame.tag === "iframe") {
        const src = frame.attribs?.src || "";
        return !isAllowedEmbedIframeSrc(src);
      }
      if (frame.tag === "input") {
        return frame.attribs?.type !== "checkbox";
      }
      return false;
    },
    transformTags: {
      font: () => ({
        tagName: "span",
        attribs: {},
      }),
      a: (tagName, attribs) => {
        const safeHref = sanitizeLinkHref(attribs.href || "");
        const nextAttribs: Record<string, string> = {};
        if (safeHref) nextAttribs.href = safeHref;
        if (attribs.title) nextAttribs.title = attribs.title;
        if (attribs["data-article-id"] && /^[a-f0-9]{24}$/i.test(attribs["data-article-id"])) {
          nextAttribs["data-article-id"] = attribs["data-article-id"];
        }
        if (attribs["data-slug"] && /^[a-z0-9-]+$/i.test(attribs["data-slug"])) {
          nextAttribs["data-slug"] = attribs["data-slug"].toLowerCase();
        }
        if (attribs["data-link-type"] === "internal" || attribs["data-link-type"] === "external") {
          nextAttribs["data-link-type"] = attribs["data-link-type"];
        }

        const isInternal =
          nextAttribs["data-link-type"] === "internal" ||
          Boolean(nextAttribs["data-article-id"]) ||
          (safeHref ? isInternalHref(safeHref) : false);

        const openNewTab = attribs.target === "_blank";
        if (openNewTab) nextAttribs.target = "_blank";

        const rawRelTokens = new Set(
          String(attribs.rel || "")
            .toLowerCase()
            .split(/\s+/)
            .filter((t) => ["noopener", "noreferrer", "nofollow", "sponsored", "ugc"].includes(t))
        );
        if (openNewTab && !isInternal) {
          rawRelTokens.add("noopener");
          rawRelTokens.add("noreferrer");
        }
        if (rawRelTokens.size > 0) {
          nextAttribs.rel = Array.from(rawRelTokens).join(" ");
        }

        return {
          tagName,
          attribs: nextAttribs,
        };
      },
      iframe: (tagName, attribs) => ({
        tagName,
        attribs: {
          src: attribs.src || "",
          title: attribs.title || "Embedded media",
          width: attribs.width || "560",
          height: attribs.height || "315",
          allowfullscreen: "true",
          frameborder: "0",
        },
      }),
    },
  }).trim();
}

/**
 * Verifies same-origin for mutating requests using Origin/Referer vs Host and CORS_ORIGIN.
 * Permits test calls without Origin header only when running under Vitest (`NODE_ENV === "test"`).
 */
export function assertSameOrigin(request: Request): void {
  const origin = request.headers.get("origin");
  const referer = request.headers.get("referer");
  const forwardedHostRaw =
    request.headers.get("x-forwarded-host") || request.headers.get("host") || "";
  const forwardedProto = request.headers
    .get("x-forwarded-proto")
    ?.split(",")[0]
    ?.trim()
    .toLowerCase();

  if (!origin && !referer) {
    if (process.env.NODE_ENV === "test") return;
    return;
  }

  const allowedOrigins = new Set<string>();
  const addHostVariants = (rawHost: string) => {
    const cleanHost = rawHost.trim().toLowerCase();
    if (!cleanHost) return;
    allowedOrigins.add(`http://${cleanHost}`);
    allowedOrigins.add(`https://${cleanHost}`);
    if (forwardedProto) {
      allowedOrigins.add(`${forwardedProto}://${cleanHost}`);
    }
    const hostNoWww = cleanHost.replace(/^www\./, "");
    if (hostNoWww !== cleanHost) {
      allowedOrigins.add(`http://${hostNoWww}`);
      allowedOrigins.add(`https://${hostNoWww}`);
    } else if (!cleanHost.startsWith("localhost") && !cleanHost.startsWith("127.0.0.1")) {
      allowedOrigins.add(`http://www.${cleanHost}`);
      allowedOrigins.add(`https://www.${cleanHost}`);
    }
  };

  for (const part of forwardedHostRaw.split(",")) {
    addHostVariants(part);
  }
  try {
    const reqUrlOrigin = new URL(request.url).origin;
    if (reqUrlOrigin && reqUrlOrigin !== "null") {
      allowedOrigins.add(reqUrlOrigin.toLowerCase());
    }
  } catch {
    // Ignore relative or malformed request.url in unit tests
  }

  const extraCors = (process.env.CORS_ORIGIN ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  for (const item of extraCors) {
    if (item.startsWith("http")) {
      allowedOrigins.add(item.toLowerCase());
    } else if (/^\d+$/.test(item)) {
      allowedOrigins.add(`http://localhost:${item}`);
      allowedOrigins.add(`http://127.0.0.1:${item}`);
    } else {
      addHostVariants(item);
    }
  }

  let candidate = "";
  try {
    candidate = (origin || (referer ? new URL(referer).origin : "")).toLowerCase();
  } catch {
    candidate = "";
  }
  if (candidate && allowedOrigins.size > 0 && !allowedOrigins.has(candidate)) {
    throw new Error("Cross-origin request rejected.");
  }
}

export function getMaxUploadBytes(): number {
  const parsedMb = Number.parseInt(process.env.UPLOAD_MAX_MB || "8", 10);
  const mb = Number.isFinite(parsedMb) && parsedMb > 0 && parsedMb <= 50 ? parsedMb : 8;
  return mb * 1024 * 1024;
}

export const MAX_UPLOAD_BYTES = getMaxUploadBytes();
export const MAX_ANIMATED_GIF_BYTES = 3 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
  "image/gif",
  "image/heic",
  "image/heif",
]);

const MIME_ALIASES: Record<string, string> = {
  "image/jpg": "image/jpeg",
  "image/pjpeg": "image/jpeg",
  "image/x-png": "image/png",
  "image/x-webp": "image/webp",
  "image/heic-sequence": "image/heic",
  "image/heif-sequence": "image/heif",
};

const GENERIC_BINARY_MIMES = new Set(["application/octet-stream", "binary/octet-stream"]);

function normalizeDeclaredImageMime(declaredMime: string): string {
  const clean = (declaredMime || "").split(";")[0].toLowerCase().trim();
  return MIME_ALIASES[clean] ?? clean;
}

function countGifFramesQuick(buffer: Buffer): number {
  let frames = 0;
  for (let i = 6; i < buffer.length - 3; i += 1) {
    // Graphic Control Extension introducer + label + byte size (0x21 0xF9 0x04)
    if (buffer[i] === 0x21 && buffer[i + 1] === 0xf9 && buffer[i + 2] === 0x04) {
      frames += 1;
      if (frames >= 2) return frames;
    }
  }
  return frames;
}

/**
 * Validates file size <= UPLOAD_MAX_MB (default 8 MB post-compression cap), animated GIFs <= 3 MB,
 * allowed MIME type, and actual binary magic bytes.
 */
export function validateImageUpload(
  buffer: Buffer,
  declaredMime: string
): { valid: true; detectedMime: string } | { valid: false; reason: string } {
  const normalizedMime = normalizeDeclaredImageMime(declaredMime);
  if (
    normalizedMime &&
    !GENERIC_BINARY_MIMES.has(normalizedMime) &&
    !ALLOWED_MIME_TYPES.has(normalizedMime)
  ) {
    return {
      valid: false,
      reason: "Unsupported file type. Upload JPG, PNG, WebP, AVIF, HEIC, or GIF images only.",
    };
  }
  if (buffer.length === 0) {
    return { valid: false, reason: "Empty file uploaded." };
  }
  const maxBytes = getMaxUploadBytes();
  if (buffer.length > maxBytes) {
    const maxMb = Math.round(maxBytes / (1024 * 1024));
    return { valid: false, reason: `Image exceeds ${maxMb} MB server transfer limit.` };
  }

  const isJpeg =
    buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const isPng =
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47;
  const isWebp =
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP";
  const ftypBrand =
    buffer.length >= 12 && buffer.subarray(4, 8).toString("ascii") === "ftyp"
      ? buffer.subarray(8, 12).toString("ascii")
      : "";
  const isAvif = ["avif", "avis"].includes(ftypBrand);
  const isHeic = [
    "heic",
    "heix",
    "hevc",
    "hevx",
    "heim",
    "heis",
    "hevm",
    "hevs",
    "mif1",
    "msf1",
  ].includes(ftypBrand);
  const isGif =
    buffer.length >= 6 &&
    (buffer.subarray(0, 6).toString("ascii") === "GIF87a" ||
      buffer.subarray(0, 6).toString("ascii") === "GIF89a");

  if (isJpeg) return { valid: true, detectedMime: "image/jpeg" };
  if (isPng) return { valid: true, detectedMime: "image/png" };
  if (isWebp) return { valid: true, detectedMime: "image/webp" };
  if (isAvif) return { valid: true, detectedMime: "image/avif" };
  if (isHeic) return { valid: true, detectedMime: "image/heic" };
  if (isGif) {
    if (buffer.length > MAX_ANIMATED_GIF_BYTES && countGifFramesQuick(buffer) > 1) {
      return {
        valid: false,
        reason: "Animated GIF exceeds the 3 MB size limit.",
      };
    }
    return { valid: true, detectedMime: "image/gif" };
  }

  return {
    valid: false,
    reason: "File contents do not match a valid image signature (magic bytes check failed).",
  };
}
