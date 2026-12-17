# Khabar By GenZ — Production Performance, Technical SEO & Google News Audit

**Date:** December 17, 2026  
**Target Canonical Origin:** `https://khabarbygenz.com`  
**Stack:** Next.js 16.4.6 (`cacheComponents: true`, webpack build), MongoDB Atlas (`ap-south-1`), Cloudinary, PM2 (`khabar`), Nginx, AWS EC2 (`ap-southeast-2`, `t3.small`, `32.236.63.128`)

---

## 1. Root Causes Identified

### A. Why Public Pages Failed to Index in Google Search Console

1. **Missing `robots.txt` served a `100 KB` HTML Not-Found Page (`HTTP 200`):**  
   There was no `src/app/robots.ts`. Requests to `/robots.txt` hit the dynamic catch-all/not-found HTML shell (`100,117` bytes, `text/html; charset=utf-8`), causing Lighthouse SEO to fail `robots-txt` (`score: 0`).
2. **Wrong Canonical Domain (`khabarbygenz.in` instead of `khabarbygenz.com`):**  
   `SITE_CONFIG.url` defaulted to `https://khabarbygenz.in` (which points to `2.57.91.91`, a different server), so `.com` emitted cross-domain `<link rel="canonical">`, `hreflang`, `/sitemap.xml`, `/rss.xml`, and JSON-LD URLs pointing off-domain.
3. **Next.js Streaming Metadata Pushed `<meta name="description">` and `<link rel="canonical">` Out of `<head>`:**  
   Because public routes read request cookies (`getRequestLocale()`) alongside Suspense streaming, Chrome/Lighthouse user agents received metadata chunks streamed inside `<body>` (~226 KB deep on article pages), failing `meta-description` in Lighthouse (`SEO: 83`).
4. **Monolithic Sitemap Without Google News Coverage:**  
   The legacy flat `src/app/sitemap.ts` mixed routes on `.in`, omitted `https://khabarbygenz.com/sitemaps/news.xml`, and reset `<lastmod>` to `new Date()` on every crawl.
5. **No Crawlable Pagination Links on Archives:**  
   Category, `/latest`, `/author/[slug]`, and `/tag/[slug]` archives only rendered a JS `<button>` for "Load More", preventing search bots from discovering deeper archive pages.

### B. Why Public Pages Responded Slowly & Shifted Layout

1. **Full Article Bodies Fetched & Serialized Into Listing Payloads:**  
   MongoDB list queries and `toArticleCardSummary` lacked DB-level field projection and length-check markers (`$strLenCP`), inflating `/` baseline HTML to `~1,172 KB` (`~800 KB` `self.__next_f` payload) and forcing mobile JS hydration blockers (`TBT: 1,180 ms`, `Perf: 40`).
2. **Missing MongoDB Compound Indexes & Uncached Tag Taxonomy Maps:**  
   Hot list queries sorted in memory on `articles` and ran collection scans on `tags` (`COLLSCAN`).
3. **Blocking `publishDueScheduledArticles()` on Public API Requests:**  
   `/api/articles` ran synchronous write/check logic before responding (`~1.9 s` uncached).
4. **Eager Route Prefetching & Unsized Tight Cover Frames:**  
   `ArticleCard` links eagerly prefetched RSC payloads (`17` upfront fetches on `/`), Hero preloaded non-active slides, YouTube embeds mounted heavy iframes before click, and `ArticlePageView` used CSS `w-auto h-auto` inside a `w-fit` flex wrapper causing `CLS = 0.145–0.195`.
5. **Unsolicited Geolocation Call on Page Load:**  
   `WeatherContext` / `useWeather` invoked `navigator.geolocation.getCurrentPosition()` on initial mount even when browser permission was `"prompt"`, dropping Lighthouse Best Practices to `0` (`geolocation-on-start`).

---

## 2. Verified Changes Implemented

### Database & Query Layer

- **Compound Indexes (`src/server/models/Article.ts`, `src/server/models/Tag.ts`, `scripts/sync-indexes.mjs`):**  
  Added and created on MongoDB Atlas (`khabar_genz_dev` via `node scripts/sync-indexes.mjs --confirm`):
  - `articles`: `{ status: 1, publishedAt: -1, _id: -1 }`, `{ status: 1, latestOrder: 1, publishedAt: -1 }`, `{ status: 1, isFeatured: 1, featuredOrder: 1, publishedAt: -1 }`, `{ status: 1, views: -1, publishedAt: -1 }`, `{ category: 1, status: 1, views: -1, publishedAt: -1 }`, `{ author: 1, status: 1, publishedAt: -1 }`, `{ author: 1, status: 1, views: -1, publishedAt: -1 }`, `{ status: 1, tag: 1, publishedAt: -1 }`, `{ tags: 1, status: 1, publishedAt: -1 }`.
  - `tags`: `{ name: 1 }`.
- **Lean Projections & Caching (`src/server/repositories/mongoArticles.repository.ts`, `src/services/cachedContent.ts`, `src/server/services/revalidate.ts`):**
  - Replaced full body transfers in list/card queries with `ARTICLE_CARD_PROJECTION` using `$cond` / `$strLenCP` presence flags (`hasEnBody`, `hasHiBody`) and `AUTHOR_CARD_SELECT`.
  - Added 60-second in-process `getCachedTagHiMap()` with invalidation via `invalidateTagHiCache()`.
  - Populated hero `width` and `height` from `MediaModel` in `getBySlug()` and passed slim `toArticleCardSummary(article)` to related/adjacent queries.
  - Added `getPublishedSitemapEntries()` and `getCachedSitemapArticles()` (`sitemaps` cache tag) invalidated on publish/edit alongside `/sitemap.xml`, `/sitemaps/*.xml`, `/rss.xml`, and `/author/[slug]`.
  - Added `Cache-Control: public, s-maxage=30|60, stale-while-revalidate=60|120` to `/api/articles` and `/api/articles/[slug]` and skipped blocking scheduled-publish scans when `CRON_SECRET` is configured.

### Rendering, CWV & Media Delivery

- **`next.config.ts`:** Enabled `htmlLimitedBots: /.*/` so canonical, description, robots, and OpenGraph metadata always render inside `<head>`.
- **`src/app/(site)/layout.tsx` & Public Components:** Preserved `<Suspense>` streaming boundaries, expanded `CLOUDINARY_WIDTHS` to `[320, 480, 640, 800, 960, 1280, 1600]`, disabled eager card prefetch (`prefetch={false}`), deferred inactive Hero slides and offscreen thumbnails, and added click-to-load facades for YouTube embeds in `SocialEmbedRenderer.tsx`.
- **`src/features/articles/ArticlePageView.tsx`:** Reserved deterministic `aspectRatio` and `width`/`maxHeight` bounds on the cover image container from SSR attributes (`width` / `height`), eliminating image layout shift (`CLS = 0`).
- **`src/features/weather/WeatherContext.tsx` & `src/features/weather/useWeather.ts`:** Guarded initial mount geolocation with `navigator.permissions.query({ name: "geolocation" })` (`state === "granted"` only), falling back cleanly to server/default forecast without prompting on load.

### Technical SEO, Canonicalization & Google News

- **Canonical Origin & Redirects (`src/lib/site.config.ts`, `src/proxy.ts`, `.env.example`):**  
  Set canonical `SITE_CONFIG.url` to `https://khabarbygenz.com` (`NEXT_PUBLIC_SITE_URL`) and added `301` permanent host redirects from `www.khabarbygenz.com`, `khabarbygenz.in`, and `www.khabarbygenz.in` to `https://khabarbygenz.com`.
- **`src/app/robots.ts`:** Serves valid `text/plain` `robots.txt` allowing public routes/assets, disallowing `/admin`, `/admin/`, `/api/`, `/saved`, `/search`, and `/style-guide`, and advertising both `/sitemap.xml` and `/sitemaps/news.xml`.
- **Segmented Sitemaps & Google News Feed (`src/server/services/sitemaps.service.ts`, `src/app/sitemap.xml/route.ts`, `src/app/sitemaps/*.xml/route.ts`):**
  - Removed legacy `src/app/sitemap.ts`.
  - Added `<sitemapindex>` at `/sitemap.xml` linking to `/sitemaps/pages.xml`, `/sitemaps/categories.xml`, `/sitemaps/articles-en.xml`, `/sitemaps/articles-hi.xml`, `/sitemaps/authors.xml`, and `/sitemaps/news.xml` (strict 48-hour window with `xmlns:news="http://www.google.com/schemas/sitemap-news/0.9"`, EN/HI `<news:language>`, `<= 1,000` entries).
- **Route Metadata & JSON-LD (`src/lib/seo.ts`, `src/app/(site)/**`):**
  - Added deterministic query-driven `?lang=hi` bilingual `canonical` + `hreflang` (`en-IN`, `hi-IN`, `x-default`), OpenGraph, and Twitter metadata across homepage, categories, articles, authors, shows, originals, and static pages.
  - Added `noindex, follow` on `/saved`, `/search`, `/style-guide`, and thin tag pages (`total < 2`).
  - Emitted escaped `application/ld+json` for `NewsMediaOrganization` + `WebSite` (with `SearchAction`) on `/`, enriched `NewsArticle` + localized `BreadcrumbList` on `/article/[slug]`, `Person` + `BreadcrumbList` on `/author/[slug]`, and `VideoObject` on `/originals` when published YouTube items exist.
- **Crawlable Archive Pagination (`src/features/articles/ArchiveListingBlock.tsx`):** Added standard `<nav aria-label=...>` `<Link rel="prev" | "next" href="?page=...">` controls below Load More.

---

## 3. Baseline vs. Verified Local Production Results

| Metric / Audit                         | Live Production Baseline (`6cd25f4`) | Optimized Local Build (`next start`) |
| -------------------------------------- | ------------------------------------ | ------------------------------------ |
| `/robots.txt`                          | `200` (`text/html`, 100,117 B 404)   | `200` (`text/plain`, 337 B)          |
| `/sitemap.xml` Domain                  | `https://khabarbygenz.in` (flat)     | `https://khabarbygenz.com` (`<sitemapindex>`, 6 sitemaps) |
| `/sitemaps/news.xml` (48h News Feed)   | Missing                              | `200` (`application/xml`, 70 entries) |
| Article `<meta name="description">`    | Streamed inside `<body>` (Lighthouse FAIL) | In `<head>` (`meta-description` PASS) |
| Home Desktop Lighthouse (`Perf / SEO`) | `67 / 92` (`CLS: 0`, `LCP: 2.3s`)    | `96 / 100` (`BP: 100`, `LCP: 1.1s`, `FCP: 0.5s`) |
| Home Mobile Lighthouse (`Perf / SEO`)  | `40 / 92` (`FCP: 3.8s`, `LCP: 6.2s`) | `52–57 / 100` (`A11y: 100`, `BP: 100`, `FCP: 1.8–1.9s`) |
| Article Desktop Lighthouse (`Perf / SEO / CLS`) | `63 / 83 / 0.152` (`LCP: 2.3s`) | `98 / 100 / 0` (`BP: 100`, `LCP: 1.1s`, `FCP: 0.4s`) |
| Article Mobile Lighthouse (`Perf / SEO / CLS`)  | `43 / 83 / 0.145` (`FCP: 6.7s`, `LCP: 6.7s`) | `58 / 100 / 0` (`A11y: 97`, `BP: 100`, `FCP: 1.3s`, `LCP: 4.9s`) |

> **Note:** Local build benchmarks connect to production Atlas (`ap-south-1`, Mumbai) from India. Remaining mobile TBT (`940–1,090 ms` on simulated throttled Moto G Power) is driven by client React hydration of homepage sections/carousel chunks; desktop performance is `96–98`.

---

## 4. Verification Summary

- `npm run format` — passed.
- `npm run typecheck` (`tsc --noEmit`) — passed (`0` errors).
- `npm run lint` (`eslint`) — passed.
- `npx vitest run --maxWorkers=1` — passed (`36/36` test files, `165/165` tests).
- `npx next build --webpack` — passed (`97/97` static/partial-prerender routes).
- `npx playwright test e2e/public-smoke.spec.ts` — passed (`6/6` viewports/themes, `0` console/overflow errors).

---

## 5. Production Deployment & Post-Deploy Checklist

### A. Why EC2 Deployment Needs Security Group Access

Live SSH (`Test-NetConnection -ComputerName 32.236.63.128 -Port 22`) timed out from client IP `106.78.27.163` because AWS EC2 Security Group restricts inbound TCP port `22`. Once port `22` is opened for your IP, run on `ubuntu@32.236.63.128`:

```bash
cd /home/ubuntu/newsbygenz
# Verify/set NEXT_PUBLIC_SITE_URL=https://khabarbygenz.com in .env.local (never commit secrets)
git pull origin main
npm ci --omit=dev || npm install
npx next build --webpack
pm2 reload khabar --update-env
pm2 logs khabar --lines 30 --nostream
```

### B. Recommended Nginx Optimization (`/etc/nginx/sites-available/...`)

Ensure Nginx terminates HTTP/2, compresses HTML/XML/JSON/JS/CSS, keeps `NEXT_PUBLIC_SITE_URL=https://khabarbygenz.com`, and never caches `/admin` or `/api` publicly:

```nginx
listen 443 ssl http2;
gzip on;
gzip_vary on;
gzip_proxied any;
gzip_comp_level 6;
gzip_types text/plain text/css application/json application/javascript application/xml application/rss+xml image/svg+xml;

location /_next/static/ {
    proxy_pass http://127.0.0.1:3000;
    add_header Cache-Control "public, max-age=31536000, immutable" always;
}

location /brand/ {
    proxy_pass http://127.0.0.1:3000;
    add_header Cache-Control "public, max-age=86400, stale-while-revalidate=604800" always;
}
```

### C. Google Search Console & News Onboarding

1. Verify Domain Property `sc-domain:khabarbygenz.com` in Google Search Console.
2. Submit **`https://khabarbygenz.com/sitemap.xml`** and **`https://khabarbygenz.com/sitemaps/news.xml`** under **Sitemaps**.
3. Use **URL Inspection -> Test Live URL** on `/` and 2 recent `/article/...` URLs and click **Request Indexing**.
4. Point `khabarbygenz.in` DNS/origin cleanly to redirect `301` to `https://khabarbygenz.com` if both domains are managed.

### D. AWS Architecture & Zero/Low-Cost Latency Recommendation

- Currently EC2 (`t3.small` in `ap-southeast-2`, Sydney) queries MongoDB Atlas in `ap-south-1` (Mumbai), adding `~140–150 ms` cross-region RTT per uncached DB query and extra user latency from India.
- **Zero-cost edge improvement:** Put **Cloudflare Free Tier** in front of `khabarbygenz.com` (Full Strict SSL with Certbot origin cert) to terminate TLS at Indian edge PoPs (`BOM`/`DEL`), enable HTTP/3 & Brotli, and edge-cache `/brand/*` + `/_next/static/*` (bypassing `/admin/*`, `/api/*`, and auth cookies).
- **Medium-term infrastructure option (no new paid services needed):** Co-locate the EC2 instance into `ap-south-1` (Mumbai) alongside MongoDB Atlas (`ap-south-1`), reducing origin-to-DB RTT from `~145 ms` to `< 3 ms` and halving Indian user TTFB.
