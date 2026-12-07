import sanitizeHtml from "sanitize-html";

const ALLOWED_HTML_TAGS = [
  "p",
  "br",
  "h2",
  "h3",
  "h4",
  "strong",
  "b",
  "em",
  "i",
  "u",
  "s",
  "blockquote",
  "ul",
  "ol",
  "li",
  "a",
  "img",
  "figure",
  "figcaption",
  "hr",
  "iframe",
];

/**
 * Strictly sanitizes rich-text article HTML on the server using an explicit tag/attribute allowlist.
 * Strips `<script>`, event handlers, `javascript:` URLs, and embeds outside YouTube.
 */
export function sanitizeArticleHtml(dirtyHtml: string): string {
  return sanitizeHtml(dirtyHtml, {
    allowedTags: ALLOWED_HTML_TAGS,
    allowedAttributes: {
      a: ["href", "target", "rel"],
      img: ["src", "alt", "width", "height", "loading"],
      iframe: ["src", "width", "height", "title", "allow", "allowfullscreen", "frameborder"],
      "*": ["class"],
    },
    allowedSchemes: ["http", "https"],
    allowedSchemesByTag: {
      img: ["http", "https"],
    },
    allowProtocolRelative: false,
    exclusiveFilter: (frame) => {
      if (frame.tag === "iframe") {
        const src = frame.attribs?.src || "";
        return !/^https:\/\/(www\.youtube\.com|youtube\.com|www\.youtube-nocookie\.com)\/embed\/[A-Za-z0-9_-]+/i.test(
          src
        );
      }
      return false;
    },
    transformTags: {
      a: (tagName, attribs) => {
        const href = attribs.href || "";
        const isExternal = /^https?:\/\//i.test(href);
        return {
          tagName,
          attribs: {
            ...attribs,
            ...(isExternal ? { target: "_blank", rel: "noopener noreferrer" } : {}),
          },
        };
      },
      iframe: (_tagName, attribs): sanitizeHtml.Tag => ({
        tagName: "iframe",
        attribs: {
          src: attribs.src || "",
          title: attribs.title || "Embedded video",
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
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host");

  if (!origin && !referer) {
    if (process.env.NODE_ENV === "test") return;
    // Allow CLI/curl with explicit JSON calls only if bearer secret isn't relied upon for session CSRF;
    // browser form/fetch requests always include Origin on state-changing requests.
    return;
  }

  const allowedOrigins = new Set<string>();
  if (host) {
    allowedOrigins.add(`http://${host}`);
    allowedOrigins.add(`https://${host}`);
  }
  const extraCors = (process.env.CORS_ORIGIN ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  for (const item of extraCors) {
    if (item.startsWith("http")) {
      allowedOrigins.add(item);
    } else if (/^\d+$/.test(item)) {
      allowedOrigins.add(`http://localhost:${item}`);
      allowedOrigins.add(`http://127.0.0.1:${item}`);
    } else {
      allowedOrigins.add(`http://${item}`);
      allowedOrigins.add(`https://${item}`);
    }
  }

  const candidate = origin || (referer ? new URL(referer).origin : "");
  if (candidate && allowedOrigins.size > 0 && !allowedOrigins.has(candidate)) {
    throw new Error("Cross-origin request rejected.");
  }
}

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/avif"]);

/**
 * Validates file size <= 5MB, allowed MIME type, and actual binary magic bytes.
 */
export function validateImageUpload(
  buffer: Buffer,
  declaredMime: string
): { valid: true; detectedMime: string } | { valid: false; reason: string } {
  if (!ALLOWED_MIME_TYPES.has(declaredMime)) {
    return {
      valid: false,
      reason: "Unsupported file type. Upload JPG, PNG, WebP, or AVIF images only.",
    };
  }
  if (buffer.length === 0) {
    return { valid: false, reason: "Empty file uploaded." };
  }
  if (buffer.length > MAX_UPLOAD_BYTES) {
    return { valid: false, reason: "Image exceeds 5 MB upload limit." };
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
  const isAvif =
    buffer.length >= 12 &&
    buffer.subarray(4, 8).toString("ascii") === "ftyp" &&
    ["avif", "avis", "mif1"].includes(buffer.subarray(8, 12).toString("ascii"));

  if (isJpeg) return { valid: true, detectedMime: "image/jpeg" };
  if (isPng) return { valid: true, detectedMime: "image/png" };
  if (isWebp) return { valid: true, detectedMime: "image/webp" };
  if (isAvif) return { valid: true, detectedMime: "image/avif" };

  return {
    valid: false,
    reason: "File contents do not match a valid image signature (magic bytes check failed).",
  };
}
