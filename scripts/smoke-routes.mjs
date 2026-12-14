#!/usr/bin/env node
/**
 * Public route smoke tester for Khabar By GenZ.
 * Requests every public route in EN and HI against a running Next.js instance
 * and fails on non-200/301 status codes or rendered runtime/serialization errors.
 *
 * Usage:
 *   npm run smoke
 *   node scripts/smoke-routes.mjs --base-url http://localhost:3000
 */
import process from "node:process";

const CATEGORY_SLUGS = [
  "politiq",
  "social-samaaj",
  "private-patrachaar",
  "desi-archive",
  "entertainment-zila",
  "genz-awaaz",
  "geo-tea",
];

const STATIC_PUBLIC_ROUTES = [
  "/about",
  "/shows",
  "/shows/bro-simple-bol",
  "/originals",
  "/latest",
  "/careers",
  "/staff",
  "/contact",
  "/tips",
  "/privacy",
  "/terms",
  "/saved",
  "/search?q=a",
];

const BAD_TEXT_PATTERNS = [
  { label: "Application error", re: /Application error/i },
  { label: "Internal Server Error", re: /Internal Server Error/i },
  { label: "[object Object]", re: /\[object Object\]/i },
  { label: "undefined token in rendered text", re: /\bundefined\b/ },
];

function parseBaseUrl(argv) {
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === "--base-url" && argv[i + 1]) {
      return argv[i + 1].replace(/\/$/, "");
    }
    if (argv[i].startsWith("--base-url=")) {
      return argv[i].slice("--base-url=".length).replace(/\/$/, "");
    }
  }
  return (process.env.SMOKE_BASE_URL || "http://localhost:3000").replace(/\/$/, "");
}

function stripNonVisibleHtml(html) {
  return html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function extractMatchingPaths(text, prefixPattern) {
  const found = [];
  const rx = new RegExp(`(${prefixPattern}[a-z0-9-]+)`, "gi");
  for (const match of text.matchAll(rx)) {
    const val = match[1];
    if (val && !found.includes(val)) {
      found.push(val);
    }
  }
  return found;
}

async function checkRoute(baseUrl, pathWithQuery, { expectXml = false } = {}) {
  const url = `${baseUrl}${pathWithQuery}`;
  const res = await fetch(url, { redirect: "manual" });
  const allowedStatuses = new Set([200, 301, 307, 308]);

  let finalRes = res;
  if ([301, 302, 307, 308].includes(res.status)) {
    const loc = res.headers.get("location");
    if (res.status !== 301 && res.status !== 308 && res.status !== 307) {
      throw new Error(`${pathWithQuery} returned unexpected redirect HTTP ${res.status}`);
    }
    if (loc) {
      const resolved = new URL(loc, baseUrl).toString();
      finalRes = await fetch(resolved);
    }
  } else if (!allowedStatuses.has(res.status)) {
    throw new Error(`${pathWithQuery} returned HTTP ${res.status}`);
  }

  if (finalRes.status !== 200) {
    throw new Error(`${pathWithQuery} resolved to HTTP ${finalRes.status}`);
  }

  const rawBody = await finalRes.text();
  const textToScan = expectXml ? rawBody : stripNonVisibleHtml(rawBody);

  for (const { label, re } of BAD_TEXT_PATTERNS) {
    if (re.test(textToScan)) {
      throw new Error(`${pathWithQuery} contains forbidden output (${label})`);
    }
  }

  return rawBody;
}

export async function runSmokeRoutes(baseUrl = "http://localhost:3000") {
  const checked = [];

  const sitemapXml = await checkRoute(baseUrl, "/sitemap.xml", { expectXml: true });
  checked.push("/sitemap.xml");
  await checkRoute(baseUrl, "/rss.xml", { expectXml: true });
  checked.push("/rss.xml");

  const homeHtmlEn = await checkRoute(baseUrl, "/?lang=en");
  checked.push("/?lang=en");
  const homeHtmlHi = await checkRoute(baseUrl, "/?lang=hi");
  checked.push("/?lang=hi");

  let combinedCorpus = `${sitemapXml}\n${homeHtmlEn}\n${homeHtmlHi}`;
  const articlePaths = extractMatchingPaths(combinedCorpus, "/article/").slice(0, 3);
  if (articlePaths.length > 0) {
    try {
      const firstArticleHtml = await checkRoute(baseUrl, articlePaths[0]);
      combinedCorpus += `\n${firstArticleHtml}`;
    } catch {
      // Article check will run in perLocaleRoutes below and report any real failure.
    }
  }
  const authorPaths = extractMatchingPaths(combinedCorpus, "/author/").slice(0, 2);
  const tagPaths = extractMatchingPaths(combinedCorpus, "/tag/").slice(0, 2);

  const perLocaleRoutes = [
    ...CATEGORY_SLUGS.map((s) => `/${s}`),
    ...articlePaths,
    ...authorPaths,
    ...tagPaths,
    ...STATIC_PUBLIC_ROUTES,
  ];

  for (const baseRoute of perLocaleRoutes) {
    const sep = baseRoute.includes("?") ? "&" : "?";
    for (const lang of ["en", "hi"]) {
      const target = `${baseRoute}${sep}lang=${lang}`;
      await checkRoute(baseUrl, target);
      checked.push(target);
    }
  }

  return {
    baseUrl,
    checkedCount: checked.length,
    discoveredArticles: articlePaths,
    discoveredAuthors: authorPaths,
    discoveredTags: tagPaths,
    checked,
  };
}

const isEntrypoint = process.argv[1] && process.argv[1].toLowerCase().endsWith("smoke-routes.mjs");

if (isEntrypoint) {
  const baseUrl = parseBaseUrl(process.argv.slice(2));
  runSmokeRoutes(baseUrl)
    .then((summary) => {
      console.log(JSON.stringify(summary, null, 2));
      process.exit(0);
    })
    .catch((err) => {
      console.error("Smoke check FAILED:", err instanceof Error ? err.message : String(err));
      process.exit(1);
    });
}
