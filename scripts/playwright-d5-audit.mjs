#!/usr/bin/env node
/**
 * Comprehensive Phase D5 Playwright Public Site Audit
 * Visits public routes across EN & HI, Light & Dark, 390 / 768 / 1440 / 1920 px,
 * exercises interactive controls, captures screenshots, and asserts zero runtime/UI errors.
 */
import fs from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { chromium } from "playwright";

const BASE_URL = (process.env.BASE_URL || "http://127.0.0.1:3100").replace(/\/$/, "");
const SCREENSHOT_DIR = process.env.SCREENSHOT_DIR || "backups/d5-screenshots";

const CATEGORY_ROUTES = [
  "/politiq",
  "/social-samaaj",
  "/private-patrachaar",
  "/desi-archive",
  "/entertainment-zila",
  "/genz-awaaz",
  "/geo-tea",
];

const STATIC_ROUTES = [
  "/",
  "/about",
  "/contact",
  "/tips",
  "/careers",
  "/staff",
  "/privacy",
  "/terms",
  "/saved",
  "/search",
];

const BAD_TEXT_RE = [
  { label: "Something went wrong", re: /Something went wrong/i },
  { label: "Application error", re: /Application error/i },
  { label: "Internal Server Error", re: /Internal Server Error/i },
  { label: "[object Object]", re: /\[object Object\]/i },
  { label: "undefined token", re: /\bundefined\b/ },
];

async function launchBrowser() {
  for (const channel of ["chrome", "msedge"]) {
    try {
      return await chromium.launch({ headless: true, channel });
    } catch {
      // Try next system channel
    }
  }
  return chromium.launch({ headless: true });
}

async function setSitePreferences(context, { locale, theme }) {
  const url = new URL(BASE_URL);
  await context.addCookies([
    {
      name: "kbg-locale",
      value: locale,
      domain: url.hostname,
      path: "/",
    },
  ]);
  await context.addInitScript((selectedTheme) => {
    try {
      window.localStorage.setItem("kbg-theme", selectedTheme);
    } catch {
      // Ignore
    }
  }, theme);
}

async function discoverDynamicRoutes() {
  const articlesRes = await fetch(`${BASE_URL}/api/articles?limit=10&lang=en`);
  const articlesJson = articlesRes.ok ? await articlesRes.json() : { items: [] };
  const articles = Array.isArray(articlesJson.items) ? articlesJson.items : [];

  const hiRes = await fetch(`${BASE_URL}/api/articles?limit=10&lang=hi`);
  const hiJson = hiRes.ok ? await hiRes.json() : { items: [] };
  const hiArticles = Array.isArray(hiJson.items) ? hiJson.items : [];

  const firstEnArticle = articles[0] || hiArticles[0];
  const firstHiArticle = hiArticles[0] || articles[0];
  const firstAuthorSlug = firstEnArticle?.author?.slug;
  const firstTag =
    (firstEnArticle?.tags && firstEnArticle.tags[0]) || firstEnArticle?.tag || "Politics";
  const tagSlug = firstTag.trim().toLowerCase().replace(/\s+/g, "-");

  return {
    enArticleUrl: firstEnArticle ? `/article/${firstEnArticle.slug}` : null,
    hiArticleUrl: firstHiArticle ? `/article/${firstHiArticle.slug}` : null,
    authorUrl: firstAuthorSlug ? `/author/${firstAuthorSlug}` : null,
    tagUrl: `/tag/${encodeURIComponent(tagSlug)}`,
    sampleQuery: firstEnArticle?.title?.match(/[A-Za-z]{4,}/)?.[0] || "Bangladesh",
    sampleTitle: firstEnArticle?.title || "",
    hiSampleQuery:
      firstHiArticle?.translations?.hi?.title?.split(/\s+/).find((w) => w.length >= 2) || "सरकार",
  };
}

async function checkPageHealth(page, route, label) {
  const consoleErrors = [];
  const pageErrors = [];
  const failedRequests = [];

  const onConsole = (msg) => {
    if (msg.type() === "error") {
      const txt = msg.text();
      // Ignore harmless canceled third-party embed noise if any, keep all app/API errors
      if (!txt.includes("ERR_BLOCKED_BY_CLIENT")) {
        consoleErrors.push(txt);
      }
    }
  };
  const onPageError = (err) => pageErrors.push(String(err));
  const onResponse = (res) => {
    const url = res.url();
    if (url.startsWith(BASE_URL) && res.status() >= 400) {
      failedRequests.push(`${res.status()} ${url}`);
    }
  };

  page.on("console", onConsole);
  page.on("pageerror", onPageError);
  page.on("response", onResponse);

  const response = await page.goto(`${BASE_URL}${route}`, {
    waitUntil: "networkidle",
    timeout: 30000,
  });
  await page.waitForTimeout(350);

  const status = response ? response.status() : 0;
  const bodyText = await page.evaluate(() => document.body.innerText || "");
  const badTexts = BAD_TEXT_RE.filter((p) => p.re.test(bodyText)).map((p) => p.label);

  const layoutIssues = await page.evaluate(() => {
    const docOverflow = document.documentElement.scrollWidth > window.innerWidth + 2;
    const clipped = [];
    const els = document.querySelectorAll("h1, h2, nav a, button");
    for (const el of els) {
      const style = window.getComputedStyle(el);
      if (
        style.display === "none" ||
        style.visibility === "hidden" ||
        (style.overflowX === "hidden" &&
          (style.textOverflow === "ellipsis" || style.webkitLineClamp !== "none"))
      ) {
        continue;
      }
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      // Only flag significant horizontal scroll overflow inside interactive single-line controls
      if (
        style.whiteSpace === "nowrap" &&
        style.overflowX === "hidden" &&
        style.textOverflow !== "ellipsis" &&
        el.scrollWidth > el.clientWidth + 4
      ) {
        clipped.push(`${el.tagName.toLowerCase()}:${(el.textContent || "").trim().slice(0, 32)}`);
      }
    }
    return {
      docOverflow,
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      clipped: clipped.slice(0, 5),
    };
  });

  page.off("console", onConsole);
  page.off("pageerror", onPageError);
  page.off("response", onResponse);

  return {
    route,
    label,
    status,
    consoleErrors,
    pageErrors,
    failedRequests,
    badTexts,
    docOverflow: layoutIssues.docOverflow,
    scrollInfo: `${layoutIssues.scrollWidth}/${layoutIssues.innerWidth}`,
    clipped: layoutIssues.clipped,
    passed:
      status >= 200 &&
      status < 400 &&
      consoleErrors.length === 0 &&
      pageErrors.length === 0 &&
      failedRequests.length === 0 &&
      badTexts.length === 0 &&
      !layoutIssues.docOverflow &&
      layoutIssues.clipped.length === 0,
  };
}

async function runInteractiveChecks(browser, dynamic, results) {
  // 1. Desktop 1440 interactive check: Theme, Lang, Search dropdown, Article Like/Save/Share, /saved, Category Sort
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await setSitePreferences(ctx, { locale: "en", theme: "light" });
  const page = await ctx.newPage();

  const consoleErrs = [];
  const failedReqs = [];
  page.on("console", (m) => {
    if (m.type() === "error" && !m.text().includes("ERR_BLOCKED_BY_CLIENT")) {
      consoleErrs.push(m.text());
    }
  });
  page.on("response", (res) => {
    if (res.url().startsWith(BASE_URL) && res.status() >= 400) {
      failedReqs.push(`${res.status()} ${res.url()}`);
    }
  });

  await page.goto(`${BASE_URL}/`, { waitUntil: "networkidle" });

  // Theme toggle check (target visible desktop button)
  const beforeDark = await page.evaluate(() => document.documentElement.classList.contains("dark"));
  const themeBtn = page
    .locator(
      "header button[aria-label*='theme' i]:visible, header button[aria-label*='mode' i]:visible"
    )
    .first();
  await themeBtn.click();
  await page.waitForTimeout(200);
  const afterDark = await page.evaluate(() => document.documentElement.classList.contains("dark"));
  results.push({
    route: "Interaction: Theme Toggle",
    label: "1440 EN",
    status: 200,
    passed: beforeDark !== afterDark,
    note: `${beforeDark} -> ${afterDark}`,
    consoleErrors: [],
    pageErrors: [],
    failedRequests: [],
    badTexts: [],
    docOverflow: false,
    clipped: [],
  });
  // Switch back to light for consistency
  await themeBtn.click();
  await page.waitForTimeout(150);

  // Hero slide pagination button (if 2+ slides)
  const slide2Btn = page.locator("section button", { hasText: /^2$/ }).first();
  if ((await slide2Btn.count()) > 0 && (await slide2Btn.isVisible())) {
    await slide2Btn.click();
    await page.waitForTimeout(200);
    const pressed = await slide2Btn.getAttribute("aria-pressed");
    results.push({
      route: "Interaction: Hero Slide Switch",
      label: "1440 EN",
      status: 200,
      passed: pressed === "true" || (await slide2Btn.getAttribute("aria-current")) !== null,
      note: `aria-pressed=${pressed}`,
      consoleErrors: [],
      pageErrors: [],
      failedRequests: [],
      badTexts: [],
      docOverflow: false,
      clipped: [],
    });
  }

  // Search debounced suggestions (250ms) with thumbnail + Enter -> /search
  const searchInput = page.locator("#header-search");
  await searchInput.click();
  await searchInput.fill(dynamic.sampleQuery);
  const listbox = page.locator("form[role='search'] [role='listbox']");
  await listbox
    .locator("img")
    .first()
    .waitFor({ state: "visible", timeout: 8000 })
    .catch(() => {});
  const suggestionsVisible = await listbox.isVisible();
  const hasThumbImg = (await listbox.locator("img").count()) > 0;
  await searchInput.press("Enter");
  await page.waitForURL(/\/search\?q=/, { timeout: 10000 });
  await page.waitForLoadState("networkidle");
  const hasHighlightMark = (await page.locator("main mark, section mark").count()) > 0;
  const savedRecent = await page.evaluate(
    () => window.localStorage.getItem("khabar:recent-searches") || ""
  );
  results.push({
    route: "Interaction: Live Search -> /search Highlight",
    label: "1440 EN",
    status: 200,
    passed:
      suggestionsVisible &&
      hasThumbImg &&
      page.url().includes("/search?q=") &&
      savedRecent.includes(dynamic.sampleQuery),
    note: `dropdown=${suggestionsVisible}, thumb=${hasThumbImg}, mark=${hasHighlightMark}`,
    consoleErrors: [],
    pageErrors: [],
    failedRequests: [],
    badTexts: [],
    docOverflow: false,
    clipped: [],
  });

  // Search filter & sort interaction
  const sortPopularBtn = page.locator("button", { hasText: /^Popular$/ }).first();
  if ((await sortPopularBtn.count()) > 0) {
    await sortPopularBtn.click();
    await page.waitForURL(/sort=popular/, { timeout: 10000 });
    await page.waitForLoadState("networkidle");
    results.push({
      route: "Interaction: Search Sort Popular",
      label: "1440 EN",
      status: 200,
      passed: page.url().includes("sort=popular"),
      note: page.url(),
      consoleErrors: [],
      pageErrors: [],
      failedRequests: [],
      badTexts: [],
      docOverflow: false,
      clipped: [],
    });
  }

  // Article Page interactions: Scroll reading progress, Like, Bookmark, Share, then /saved
  if (dynamic.enArticleUrl) {
    await page.goto(`${BASE_URL}${dynamic.enArticleUrl}`, { waitUntil: "networkidle" });
    await page.evaluate(() => window.scrollTo(0, 500));
    await page.waitForTimeout(300);

    // Like button
    const likeBtn = page
      .locator("aside button[aria-label*='Like'], aside button[aria-label*='Unlike']")
      .first();
    const likeBefore = await likeBtn.getAttribute("aria-pressed");
    await likeBtn.click();
    await page.waitForTimeout(350);
    const likeAfter = await likeBtn.getAttribute("aria-pressed");
    // Toggle back so DB count stays clean
    await likeBtn.click();
    await page.waitForTimeout(250);

    // Bookmark button -> khabar:saved
    const saveBtn = page
      .locator("aside button[aria-label*='Save'], aside button[aria-label*='bookmark' i]")
      .first();
    await saveBtn.click();
    await page.waitForTimeout(250);
    const savedStorage = await page.evaluate(
      () => window.localStorage.getItem("khabar:saved") || "[]"
    );
    const savedCount = JSON.parse(savedStorage).length;

    // Share menu -> popover + copy link (target visible rail dialog)
    const shareBtn = page.locator("aside button[aria-label*='Share']:visible").first();
    await shareBtn.click();
    await page.waitForTimeout(200);
    const shareDialog = page.locator("[role='dialog'][aria-label*='Share']:visible").first();
    const shareOpen = await shareDialog.isVisible();
    const copyBtn = shareDialog.locator("button", { hasText: /Copy link/i }).first();
    await copyBtn.click();
    await page.waitForTimeout(200);
    const shareLinkCount = await shareDialog.locator("button").count();

    results.push({
      route: "Interaction: Article Like / Save / Share",
      label: "1440 EN",
      status: 200,
      passed: likeBefore !== likeAfter && savedCount >= 1 && shareOpen && shareLinkCount >= 7,
      note: `like:${likeBefore}->${likeAfter}, saved=${savedCount}, shareOpen=${shareOpen}, networks=${shareLinkCount}`,
      consoleErrors: [],
      pageErrors: [],
      failedRequests: [],
      badTexts: [],
      docOverflow: false,
      clipped: [],
    });

    // Verify /saved shows the article & Remove button works
    await page.goto(`${BASE_URL}/saved`, { waitUntil: "networkidle" });
    await page.waitForTimeout(300);
    const hasSavedCard = (await page.locator("article, a[href*='/article/']").count()) > 0;
    const removeBtn = page.locator("button", { hasText: /^Remove$/ }).first();
    let removedCleanly = false;
    if ((await removeBtn.count()) > 0) {
      await removeBtn.click();
      await page.waitForTimeout(250);
      const afterRemove = await page.evaluate(
        () => JSON.parse(window.localStorage.getItem("khabar:saved") || "[]").length
      );
      removedCleanly = afterRemove === 0;
    }
    results.push({
      route: "Interaction: /saved List & Remove",
      label: "1440 EN",
      status: 200,
      passed: hasSavedCard && removedCleanly,
      note: `cardShown=${hasSavedCard}, removed=${removedCleanly}`,
      consoleErrors: [],
      pageErrors: [],
      failedRequests: [],
      badTexts: [],
      docOverflow: false,
      clipped: [],
    });
  }

  // Category Sort Popular
  await page.goto(`${BASE_URL}/politiq`, { waitUntil: "networkidle" });
  const catPopular = page.locator("button", { hasText: /^Popular$/ }).first();
  if ((await catPopular.count()) > 0) {
    await catPopular.click();
    await page.waitForTimeout(350);
    const pressed = await catPopular.getAttribute("aria-pressed");
    results.push({
      route: "Interaction: Category Sort Popular",
      label: "1440 EN",
      status: 200,
      passed: pressed === "true",
      note: `aria-pressed=${pressed}`,
      consoleErrors: [],
      pageErrors: [],
      failedRequests: [],
      badTexts: [],
      docOverflow: false,
      clipped: [],
    });
  }

  // Language switcher EN -> हिन्दी
  const hiLangBtn = page.locator("header button", { hasText: /हिन्दी/ }).first();
  if ((await hiLangBtn.count()) > 0) {
    await hiLangBtn.click();
    await page.waitForTimeout(450);
    const docLang = await page.evaluate(() => document.documentElement.lang);
    results.push({
      route: "Interaction: Language Toggle EN->HI",
      label: "1440",
      status: 200,
      passed: docLang === "hi",
      note: `html[lang]=${docLang}`,
      consoleErrors: [],
      pageErrors: [],
      failedRequests: [],
      badTexts: [],
      docOverflow: false,
      clipped: [],
    });
  }

  // Unknown category/author/tag 404 check (should render designed 404 without "Something went wrong")
  const realConsoleErrs = [...consoleErrs];
  const realFailedReqs = [...failedReqs];
  for (const unknownRoute of [
    "/no-such-category-xyz",
    "/author/no-such-author-xyz",
    "/tag/no-such-tag-xyz",
  ]) {
    const res = await page.goto(`${BASE_URL}${unknownRoute}`, { waitUntil: "networkidle" });
    await page.waitForTimeout(250);
    const txt = await page.evaluate(() => document.body.innerText || "");
    const clean404 =
      (res?.status() === 404 || /404/.test(txt)) &&
      !/Something went wrong|Application error/i.test(txt) &&
      /404|Back to Home|होम/i.test(txt);
    results.push({
      route: `Designed 404: ${unknownRoute}`,
      label: "1440 HI/EN",
      status: res?.status() || 0,
      passed: clean404,
      note: clean404 ? "Clean 404 page" : "Bad 404 render",
      consoleErrors: [],
      pageErrors: [],
      failedRequests: [],
      badTexts: [],
      docOverflow: false,
      clipped: [],
    });
  }

  if (realConsoleErrs.length > 0 || realFailedReqs.length > 0) {
    results.push({
      route: "Interactive Session Global Errors",
      label: "1440",
      status: 500,
      passed: false,
      consoleErrors: realConsoleErrs,
      pageErrors: [],
      failedRequests: realFailedReqs,
      badTexts: [],
      docOverflow: false,
      clipped: [],
    });
  }
  await ctx.close();

  // Mobile 390px Drawer + Search + Sticky bottom bar check
  const mCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await setSitePreferences(mCtx, { locale: "en", theme: "dark" });
  const mPage = await mCtx.newPage();
  await mPage.goto(`${BASE_URL}/`, { waitUntil: "networkidle" });

  const menuBtn = mPage
    .locator(
      "header button[aria-label*='menu' i]:visible, header button[aria-label*='Menu' i]:visible"
    )
    .first();
  await menuBtn.click();
  await mPage.waitForTimeout(300);
  const drawerDialog = mPage.locator("[role='dialog']").first();
  const drawerVisible = await drawerDialog.isVisible();
  const drawerSearch = mPage.locator("#drawer-search");
  let drawerLiveWorked = false;
  if (await drawerSearch.isVisible()) {
    await drawerSearch.fill(dynamic.sampleQuery);
    await mPage.waitForTimeout(450);
    drawerLiveWorked =
      (await drawerDialog.locator("img").count()) > 0 ||
      (await drawerDialog.locator("a[href*='/article/']").count()) > 0;
  }
  results.push({
    route: "Interaction: Mobile Drawer + Live Search",
    label: "390 Dark",
    status: 200,
    passed: drawerVisible && drawerLiveWorked,
    note: `drawer=${drawerVisible}, liveImg=${drawerLiveWorked}`,
    consoleErrors: [],
    pageErrors: [],
    failedRequests: [],
    badTexts: [],
    docOverflow: false,
    clipped: [],
  });
  await mCtx.close();
}

async function captureScreenshots(browser, dynamic) {
  await fs.mkdir(SCREENSHOT_DIR, { recursive: true });
  const keyRoutes = [
    { name: "home", path: "/" },
    ...(dynamic.enArticleUrl ? [{ name: "article", path: dynamic.enArticleUrl }] : []),
    { name: "category", path: "/politiq" },
    { name: "search", path: `/search?q=${encodeURIComponent(dynamic.sampleQuery)}` },
    { name: "saved", path: "/saved" },
  ];

  const matrix = [
    { width: 390, height: 844, theme: "light", locale: "en", tag: "390-light-en" },
    { width: 390, height: 844, theme: "dark", locale: "hi", tag: "390-dark-hi" },
    { width: 768, height: 1024, theme: "light", locale: "en", tag: "768-light-en" },
    { width: 1440, height: 900, theme: "dark", locale: "en", tag: "1440-dark-en" },
    { width: 1440, height: 900, theme: "light", locale: "hi", tag: "1440-light-hi" },
    { width: 1920, height: 1080, theme: "dark", locale: "en", tag: "1920-dark-en" },
  ];

  for (const cfg of matrix) {
    const ctx = await browser.newContext({ viewport: { width: cfg.width, height: cfg.height } });
    await setSitePreferences(ctx, { locale: cfg.locale, theme: cfg.theme });
    const page = await ctx.newPage();
    for (const r of keyRoutes) {
      await page.goto(`${BASE_URL}${r.path}`, { waitUntil: "networkidle" });
      await page.waitForTimeout(300);
      await page.screenshot({
        path: path.join(SCREENSHOT_DIR, `${r.name}-${cfg.tag}.png`),
        fullPage: false,
      });
    }
    await ctx.close();
  }
}

async function main() {
  const dynamic = await discoverDynamicRoutes();
  const routesToSweep = [
    ...STATIC_ROUTES,
    ...CATEGORY_ROUTES,
    ...(dynamic.enArticleUrl ? [dynamic.enArticleUrl] : []),
    ...(dynamic.authorUrl ? [dynamic.authorUrl] : []),
    dynamic.tagUrl,
    `/search?q=${encodeURIComponent(dynamic.sampleQuery)}`,
  ];

  const browser = await launchBrowser();
  const results = [];

  try {
    const sweepMatrix = [
      { width: 1440, height: 900, locale: "en", theme: "light", label: "1440 EN Light" },
      { width: 390, height: 844, locale: "en", theme: "dark", label: "390 EN Dark" },
      { width: 1440, height: 900, locale: "hi", theme: "dark", label: "1440 HI Dark" },
      { width: 390, height: 844, locale: "hi", theme: "light", label: "390 HI Light" },
    ];

    for (const cfg of sweepMatrix) {
      const ctx = await browser.newContext({ viewport: { width: cfg.width, height: cfg.height } });
      await setSitePreferences(ctx, { locale: cfg.locale, theme: cfg.theme });
      const page = await ctx.newPage();

      for (const route of routesToSweep) {
        const target =
          cfg.locale === "hi" && route.startsWith("/article/") && dynamic.hiArticleUrl
            ? dynamic.hiArticleUrl
            : cfg.locale === "hi" && route.startsWith("/search?q=")
              ? `/search?q=${encodeURIComponent(dynamic.hiSampleQuery)}`
              : route;

        const r = await checkPageHealth(page, target, cfg.label);
        results.push(r);
      }
      await ctx.close();
    }

    await runInteractiveChecks(browser, dynamic, results);
    await captureScreenshots(browser, dynamic);
  } finally {
    await browser.close();
  }

  const failed = results.filter((r) => !r.passed);
  const summary = {
    totalChecks: results.length,
    passedCount: results.length - failed.length,
    failedCount: failed.length,
    results,
  };

  await fs.mkdir(SCREENSHOT_DIR, { recursive: true });
  await fs.writeFile(
    path.join(SCREENSHOT_DIR, "audit-report.json"),
    JSON.stringify(summary, null, 2),
    "utf8"
  );

  console.log(
    `\nPlaywright D5 Audit: ${summary.passedCount}/${summary.totalChecks} checks passed.`
  );
  for (const r of results) {
    const flag = r.passed ? "PASS" : "FAIL";
    const extras = [
      r.consoleErrors?.length ? `console=[${r.consoleErrors.join("; ")}]` : "",
      r.pageErrors?.length ? `pageErr=[${r.pageErrors.join("; ")}]` : "",
      r.failedRequests?.length ? `http=[${r.failedRequests.join("; ")}]` : "",
      r.badTexts?.length ? `badText=[${r.badTexts.join("; ")}]` : "",
      r.docOverflow ? `overflow=${r.scrollInfo}` : "",
      r.clipped?.length ? `clipped=[${r.clipped.join(", ")}]` : "",
      r.note ? r.note : "",
    ]
      .filter(Boolean)
      .join(" | ");
    console.log(`[${flag}] ${r.label} :: ${r.route} (${r.status})${extras ? ` -- ${extras}` : ""}`);
  }

  if (failed.length > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("Playwright D5 audit failed:", err);
  process.exit(1);
});
