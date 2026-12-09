/**
 * Pure normalized social embed parser & URL/iframe security validator.
 * Zero raw third-party `<script>` HTML is ever persisted to the database.
 */

export type EmbedProvider =
  | "youtube"
  | "instagram"
  | "x"
  | "facebook"
  | "threads"
  | "tiktok"
  | "linkedin"
  | "reddit"
  | "spotify"
  | "soundcloud"
  | "google-maps"
  | "generic";

export type EmbedRenderMode = "iframe" | "social-widget" | "link-card";

export interface NormalizedEmbed {
  provider: EmbedProvider;
  url: string;
  id: string;
  iframeSrc?: string;
  embedType: EmbedRenderMode;
  aspectRatio: "16/9" | "9/16" | "4/5" | "1/1" | "compact";
  title: string;
}

export const EMBED_PROVIDER_LABELS: Record<EmbedProvider, string> = {
  youtube: "YouTube",
  instagram: "Instagram",
  x: "X (Twitter)",
  facebook: "Facebook",
  threads: "Threads",
  tiktok: "TikTok",
  linkedin: "LinkedIn",
  reddit: "Reddit",
  spotify: "Spotify",
  soundcloud: "SoundCloud",
  "google-maps": "Google Maps",
  generic: "Embed",
};

/**
 * Strict whitelist of trusted iframe `src` hostnames for both `sanitizeArticleHtml`
 * and `Content-Security-Policy` (`frame-src`).
 */
export const ALLOWED_EMBED_IFRAME_HOSTS = [
  "www.youtube.com",
  "youtube.com",
  "www.youtube-nocookie.com",
  "www.instagram.com",
  "instagram.com",
  "platform.twitter.com",
  "www.facebook.com",
  "facebook.com",
  "www.threads.net",
  "threads.net",
  "www.threads.com",
  "www.tiktok.com",
  "www.linkedin.com",
  "www.redditmedia.com",
  "embed.reddit.com",
  "open.spotify.com",
  "w.soundcloud.com",
  "www.google.com",
  "maps.google.com",
] as const;

export const CSP_FRAME_SRC_DOMAINS = [
  "'self'",
  "https://www.youtube.com",
  "https://youtube.com",
  "https://www.youtube-nocookie.com",
  "https://www.instagram.com",
  "https://platform.twitter.com",
  "https://syndication.twitter.com",
  "https://www.facebook.com",
  "https://web.facebook.com",
  "https://www.threads.net",
  "https://www.threads.com",
  "https://www.tiktok.com",
  "https://www.linkedin.com",
  "https://www.redditmedia.com",
  "https://embed.reddit.com",
  "https://open.spotify.com",
  "https://w.soundcloud.com",
  "https://www.google.com",
  "https://maps.google.com",
] as const;

export function isAllowedEmbedIframeSrc(rawSrc: string): boolean {
  try {
    const parsed = new URL(rawSrc.trim());
    if (parsed.protocol !== "https:") return false;
    const host = parsed.hostname.toLowerCase();
    return (ALLOWED_EMBED_IFRAME_HOSTS as readonly string[]).includes(host);
  } catch {
    return false;
  }
}

function extractUrlFromInput(rawInput: string): {
  candidateUrl: string;
  iframeSrc?: string;
} {
  const trimmed = rawInput.trim();
  if (!trimmed) return { candidateUrl: "" };

  // Handle pasted <iframe> snippet safely (extract src only, discard rest of HTML/script)
  const iframeSrcMatch = trimmed.match(/<iframe[^>]+src=["']([^"']+)["']/i);
  if (iframeSrcMatch?.[1]) {
    const src = iframeSrcMatch[1].trim();
    return { candidateUrl: src, iframeSrc: src };
  }

  // Handle pasted blockquote embed snippet (`cite="..."` or permalink `<a href="...">`)
  const citeMatch = trimmed.match(/cite=["']([^"']+)["']/i);
  if (citeMatch?.[1]) {
    return { candidateUrl: citeMatch[1].trim() };
  }
  const instgrmMatch = trimmed.match(/data-instgrm-permalink=["']([^"']+)["']/i);
  if (instgrmMatch?.[1]) {
    return { candidateUrl: instgrmMatch[1].trim() };
  }
  const hrefMatches = [...trimmed.matchAll(/<a[^>]+href=["'](https?:\/\/[^"']+)["']/gi)];
  if (hrefMatches.length > 0) {
    const lastHref = hrefMatches[hrefMatches.length - 1]?.[1];
    if (lastHref) return { candidateUrl: lastHref.trim() };
  }

  return { candidateUrl: trimmed };
}

function safeParseUrl(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Parse and normalize any supported social URL or pasted iframe snippet into a safe
 * structured embed payload. Returns `null` if input is invalid, unsafe, or non-whitelisted.
 */
export function parseEmbedInput(rawInput: string): NormalizedEmbed | null {
  const { candidateUrl, iframeSrc } = extractUrlFromInput(rawInput);
  const parsed = safeParseUrl(candidateUrl);
  if (!parsed) return null;

  // Enforce https on external URLs
  parsed.protocol = "https:";
  const host = parsed.hostname.toLowerCase().replace(/^m\./, "");
  const cleanUrl = parsed.toString();

  // 1. YouTube (watch, shorts, youtu.be, live, embed, playlist)
  if (
    host === "youtube.com" ||
    host === "www.youtube.com" ||
    host === "www.youtube-nocookie.com" ||
    host === "youtu.be"
  ) {
    let videoId = "";
    const listId = parsed.searchParams.get("list") || "";
    if (host === "youtu.be") {
      videoId = parsed.pathname.split("/").filter(Boolean)[0] || "";
    } else if (parsed.pathname.startsWith("/shorts/")) {
      videoId = parsed.pathname.split("/")[2] || "";
      return {
        provider: "youtube",
        url: cleanUrl,
        id: videoId || cleanUrl,
        iframeSrc: `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}`,
        embedType: "iframe",
        aspectRatio: "9/16",
        title: "YouTube Short",
      };
    } else if (parsed.pathname.startsWith("/embed/")) {
      videoId = parsed.pathname.split("/")[2] || "";
    } else if (parsed.pathname.startsWith("/live/")) {
      videoId = parsed.pathname.split("/")[2] || "";
    } else if (parsed.pathname === "/playlist" && listId) {
      return {
        provider: "youtube",
        url: cleanUrl,
        id: listId,
        iframeSrc: `https://www.youtube-nocookie.com/embed/videoseries?list=${encodeURIComponent(listId)}`,
        embedType: "iframe",
        aspectRatio: "16/9",
        title: "YouTube Playlist",
      };
    } else {
      videoId = parsed.searchParams.get("v") || "";
    }

    if (videoId || listId) {
      const embedTarget =
        videoId && listId
          ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}?list=${encodeURIComponent(listId)}`
          : videoId
            ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}`
            : `https://www.youtube-nocookie.com/embed/videoseries?list=${encodeURIComponent(listId)}`;
      return {
        provider: "youtube",
        url: cleanUrl,
        id: videoId || listId,
        iframeSrc: embedTarget,
        embedType: "iframe",
        aspectRatio: "16/9",
        title: "YouTube Video",
      };
    }
  }

  // 2. Instagram (post, reel, tv)
  if (host === "instagram.com" || host === "www.instagram.com") {
    const match = parsed.pathname.match(/^\/(p|reel|reels|tv)\/([A-Za-z0-9_-]+)/);
    const kind = match?.[1] === "reels" ? "reel" : match?.[1] || "p";
    const shortcode = match?.[2] || "";
    if (shortcode) {
      const canonicalPostUrl = `https://www.instagram.com/${kind}/${shortcode}/`;
      return {
        provider: "instagram",
        url: canonicalPostUrl,
        id: shortcode,
        iframeSrc: `https://www.instagram.com/${kind}/${encodeURIComponent(shortcode)}/embed/`,
        embedType: "social-widget",
        aspectRatio: kind === "reel" ? "9/16" : "4/5",
        title: kind === "reel" ? "Instagram Reel" : "Instagram Post",
      };
    }
  }

  // 3. X / Twitter
  if (
    host === "x.com" ||
    host === "www.x.com" ||
    host === "twitter.com" ||
    host === "www.twitter.com" ||
    host === "platform.twitter.com"
  ) {
    const statusMatch = parsed.pathname.match(/\/status\/(\d+)/);
    const idParam = parsed.searchParams.get("id");
    const tweetId = statusMatch?.[1] || (host === "platform.twitter.com" && idParam ? idParam : "");
    if (tweetId) {
      const canonical =
        host === "platform.twitter.com"
          ? `https://x.com/i/status/${tweetId}`
          : cleanUrl.replace("twitter.com", "x.com");
      return {
        provider: "x",
        url: canonical,
        id: tweetId,
        iframeSrc: `https://platform.twitter.com/embed/Tweet.html?id=${encodeURIComponent(tweetId)}`,
        embedType: "social-widget",
        aspectRatio: "4/5",
        title: "Post on X",
      };
    }
  }

  // 4. Facebook (posts, videos, reels, plugins)
  if (
    host === "facebook.com" ||
    host === "www.facebook.com" ||
    host === "web.facebook.com" ||
    host === "fb.watch"
  ) {
    const isVideo =
      host === "fb.watch" ||
      parsed.pathname.includes("/videos/") ||
      parsed.pathname.includes("/watch") ||
      parsed.pathname.includes("/reel/");
    const hrefParam = parsed.searchParams.get("href");
    const targetUrl = parsed.pathname.startsWith("/plugins/") && hrefParam ? hrefParam : cleanUrl;
    const pluginEndpoint = isVideo ? "video.php" : "post.php";
    const id = parsed.pathname.replace(/[^a-zA-Z0-9_-]+/g, "-").slice(-40) || "fb-post";
    return {
      provider: "facebook",
      url: targetUrl,
      id,
      iframeSrc: `https://www.facebook.com/plugins/${pluginEndpoint}?href=${encodeURIComponent(targetUrl)}&show_text=true&width=500`,
      embedType: "social-widget",
      aspectRatio: isVideo ? "16/9" : "4/5",
      title: isVideo ? "Facebook Video" : "Facebook Post",
    };
  }

  // 5. Threads
  if (
    host === "threads.net" ||
    host === "www.threads.net" ||
    host === "threads.com" ||
    host === "www.threads.com"
  ) {
    const postMatch = parsed.pathname.match(/\/@[^/]+\/post\/([A-Za-z0-9_-]+)/);
    const id = postMatch?.[1] || parsed.pathname.replace(/[^a-zA-Z0-9_-]+/g, "");
    if (id) {
      const canonical = `https://www.threads.net${parsed.pathname}`;
      return {
        provider: "threads",
        url: canonical,
        id,
        iframeSrc: `${canonical.replace(/\/$/, "")}/embed`,
        embedType: "social-widget",
        aspectRatio: "4/5",
        title: "Threads Post",
      };
    }
  }

  // 6. TikTok
  if (host === "tiktok.com" || host === "www.tiktok.com" || host === "vm.tiktok.com") {
    const videoMatch = parsed.pathname.match(/\/video\/(\d+)/);
    const videoId = videoMatch?.[1] || parsed.pathname.split("/").filter(Boolean).pop() || "";
    if (videoId) {
      return {
        provider: "tiktok",
        url: cleanUrl,
        id: videoId,
        iframeSrc: /^\d+$/.test(videoId)
          ? `https://www.tiktok.com/embed/v2/${encodeURIComponent(videoId)}`
          : undefined,
        embedType: /^\d+$/.test(videoId) ? "iframe" : "link-card",
        aspectRatio: "9/16",
        title: "TikTok Video",
      };
    }
  }

  // 7. LinkedIn
  if (host === "linkedin.com" || host === "www.linkedin.com") {
    const urnMatch = cleanUrl.match(/(urn:li:(?:activity|share|ugcPost):\d+)/i);
    const activityMatch = cleanUrl.match(/activity-(\d+)/i);
    const urn = urnMatch?.[1] || (activityMatch?.[1] ? `urn:li:activity:${activityMatch[1]}` : "");
    if (urn) {
      return {
        provider: "linkedin",
        url: cleanUrl,
        id: urn,
        iframeSrc: `https://www.linkedin.com/embed/feed/update/${encodeURIComponent(urn)}`,
        embedType: "iframe",
        aspectRatio: "4/5",
        title: "LinkedIn Post",
      };
    }
    if (parsed.pathname.includes("/posts/") || parsed.pathname.includes("/feed/")) {
      return {
        provider: "linkedin",
        url: cleanUrl,
        id: parsed.pathname.slice(-32),
        embedType: "link-card",
        aspectRatio: "compact",
        title: "LinkedIn Update",
      };
    }
  }

  // 8. Reddit
  if (
    host === "reddit.com" ||
    host === "www.reddit.com" ||
    host === "old.reddit.com" ||
    host === "www.redditmedia.com" ||
    host === "embed.reddit.com"
  ) {
    const commentMatch = parsed.pathname.match(/(\/r\/[^/]+\/comments\/[a-z0-9]+(?:\/[^/]*)?)/i);
    const idMatch = parsed.pathname.match(/\/comments\/([a-z0-9]+)/i);
    if (commentMatch?.[1] && idMatch?.[1]) {
      return {
        provider: "reddit",
        url: `https://www.reddit.com${commentMatch[1]}`,
        id: idMatch[1],
        iframeSrc: `https://embed.reddit.com${commentMatch[1]}?embed=true&ref_source=embed`,
        embedType: "iframe",
        aspectRatio: "4/5",
        title: "Reddit Thread",
      };
    }
  }

  // 9. Spotify
  if (host === "open.spotify.com") {
    const match = parsed.pathname.match(
      /^\/(?:intl-[a-z]+\/)?(track|album|playlist|episode|show)\/([A-Za-z0-9]+)/
    );
    if (match?.[1] && match?.[2]) {
      const kind = match[1];
      const id = match[2];
      return {
        provider: "spotify",
        url: cleanUrl,
        id,
        iframeSrc: `https://open.spotify.com/embed/${kind}/${encodeURIComponent(id)}?utm_source=generator`,
        embedType: kind === "track" || kind === "episode" ? "iframe" : "iframe",
        aspectRatio: kind === "track" || kind === "episode" ? "compact" : "1/1",
        title: `Spotify ${kind}`,
      };
    }
  }

  // 10. SoundCloud
  if (host === "soundcloud.com" || host === "www.soundcloud.com" || host === "w.soundcloud.com") {
    if (host === "w.soundcloud.com") {
      return {
        provider: "soundcloud",
        url: parsed.searchParams.get("url") || cleanUrl,
        id: parsed.searchParams.get("url") || cleanUrl,
        iframeSrc: cleanUrl,
        embedType: "iframe",
        aspectRatio: "compact",
        title: "SoundCloud Audio",
      };
    }
    const segs = parsed.pathname.split("/").filter(Boolean);
    if (segs.length >= 2) {
      return {
        provider: "soundcloud",
        url: cleanUrl,
        id: segs.join("/"),
        iframeSrc: `https://w.soundcloud.com/player/?url=${encodeURIComponent(cleanUrl)}&color=%23d6001c&auto_play=false&hide_related=false&show_comments=false&show_user=true`,
        embedType: "iframe",
        aspectRatio: "compact",
        title: "SoundCloud Track",
      };
    }
  }

  // 11. Google Maps
  if (
    host === "www.google.com" ||
    host === "google.com" ||
    host === "www.google.co.in" ||
    host === "google.co.in" ||
    host === "maps.google.com" ||
    host === "maps.app.goo.gl"
  ) {
    if (
      parsed.pathname.startsWith("/maps") ||
      host === "maps.google.com" ||
      host === "maps.app.goo.gl"
    ) {
      const isDirectEmbed = parsed.pathname.includes("/maps/embed");
      const queryParam =
        parsed.searchParams.get("q") ||
        parsed.searchParams.get("query") ||
        parsed.pathname.replace(/^\/maps\/(?:place|search)\//, "").split("/")[0] ||
        cleanUrl;
      const embedSrc = isDirectEmbed
        ? cleanUrl
        : `https://www.google.com/maps?q=${encodeURIComponent(decodeURIComponent(queryParam))}&output=embed`;
      return {
        provider: "google-maps",
        url: cleanUrl,
        id: parsed.pathname.slice(-32) || "map",
        iframeSrc: embedSrc,
        embedType: host === "maps.app.goo.gl" ? "link-card" : "iframe",
        aspectRatio: "16/9",
        title: "Google Maps Location",
      };
    }
  }

  // 12. Generic pasted whitelisted iframe only
  if (iframeSrc && isAllowedEmbedIframeSrc(iframeSrc)) {
    return {
      provider: "generic",
      url: iframeSrc,
      id: iframeSrc,
      iframeSrc,
      embedType: "iframe",
      aspectRatio: "16/9",
      title: "Embedded Content",
    };
  }

  return null;
}
