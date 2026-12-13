# Khabar By GenZ

**Bold. Honest. Unapologetically GenZ.**

Web platform and newsroom CMS for **Khabar By GenZ**, a youth-focused Indian digital journalism publication featuring dynamic hero storytelling, seven editorial beats (`PolitiQ`, `Social Circuit`, `Samaj Central`, `Hisaab Kitaab`, `Hustle`, `The Desi Archive`, `Sports Zila`), original `Shows`, real-time geolocation weather, an integrated MongoDB CMS dashboard (`/admin`), and full Light & Dark theme support in English & Hindi.

## Architecture Overview

```text
  Public Readers (/ , /[category], /article/[slug], /tag/[slug], /author/[slug], /contact, /tips)
          │
          ▼  Next 16 App Router (SSR + Suspense + "use cache" w/ cacheTag)
  ┌──────────────────────────────────────────────────────────────┐
  │                 articlesRepository                           │
  │   MongoArticleRepository ──(fallback if DB unreachable)──▶   │
  │                                  MockArticleRepository       │
  └───────▲──────────────────────────────────────────────────────┘
          │ revalidateTag("articles", "category:*", "article:*", "max")
  ┌───────┴──────────────────────────────────────────────────────┐
  │        Admin CMS (/admin/*) + Route Handlers (/api/admin/*)  │
  │  • JWT Cookie Auth (jose HS256 HttpOnly, bcryptjs cost 12)   │
  │  • RBAC Guards (super_admin, editor, author)                 │
  │  • Homepage Manager (auto/pin Hero, Trending, Ticker)        │
  │  • Tiptap EN/HI Editor + sanitize-html XSS filter            │
  │  • Shows, Originals, Categories, Authors, Users & Audit Logs │
  │  • Sharp WebP/AVIF Image Pipeline (Local / Cloudinary / R2)  │
  │  • Mongoose 12-Collection Store + AuditLog Trail             │
  └──────────────────────────────────────────────────────────────┘
```

## Tech Stack

- **Framework:** Next.js 16 (App Router, `cacheComponents: true`, `src/` directory, `@/*` import alias)
- **Language:** TypeScript (`strict: true`)
- **Database:** MongoDB + Mongoose (`src/server/models/`) with graceful Mock fallback
- **Auth & Security:** `jose` (HS256 signed HttpOnly cookies), `bcryptjs` (cost 12), `sanitize-html`, rate limiting, CSRF origin assertions
- **Rich Text & Media:** Tiptap v3 (`@tiptap/react`) + `sharp` (auto WebP, AVIF, thumb, blur placeholder)
- **Styling:** Tailwind CSS v4 + CSS Design Tokens (`src/styles/tokens.css`)
- **Theming:** `next-themes` (Light & Dark modes)
- **Fonts (`next/font/google`):** `Anton` (`--font-display`), `League Spartan` (`--font-heading`), `DM Sans` (`--font-sans`)
- **Testing:** Vitest + `mongodb-memory-server` (`khabar_genz_test`)

## Getting Started

1. **Install dependencies:**

   ```bash
   npm install
   ```

2. **Configure environment variables:**

   Copy `.env.example` to `.env.local` and populate all required variables (never commit `.env.local`).
   Required/supported variable names (see `.env.example`):
   - `MONGODB_URI` & `MONGODB_DB` (use a `_dev` suffix in development, e.g. `khabar_genz_dev`)
   - `SESSION_SECRET` (32+ chars), `SESSION_MAX_AGE_DAYS`, `COOKIE_DOMAIN`
   - `REVALIDATION_SECRET`, `CRON_SECRET`, `PORT`, `CORS_ORIGIN`
   - `ADMIN_SEED_EMAIL`, `ADMIN_SEED_PASSWORD` (used only when running `npm run db:seed`)
   - `OPENWEATHER_API_KEY`, `WEATHER_DEFAULT_CITY`, `WEATHER_DEFAULT_LAT`, `WEATHER_DEFAULT_LON`
   - `TRANSLATE_PROVIDER` (`free` | `libretranslate` | `google` | `none`, default `free`), `LIBRETRANSLATE_URL` (default `http://127.0.0.1:5000`), `LIBRETRANSLATE_API_KEY`, `GOOGLE_TRANSLATE_API_KEY` (note: `free` requires no key but uses an unofficial endpoint that may be rate-limited or blocked; falls back to `pending-retry` on repeated 429/403).

3. **Verify database connection & seed initial data:**

   ```bash
   npm run db:check
   npm run db:seed
   ```

   > Safety guard: `scripts/seed.mjs` and `scripts/db-check.mjs` refuse any database whose name does not end with `_dev` or `_test`.

   `db:seed` is idempotent and seeds the 7 Indian editorial categories, core topic tags, 7 newsroom authors, initial articles, shows, videos, sample enquiries, global site settings, and a `super_admin` user (using `ADMIN_SEED_EMAIL` / `ADMIN_SEED_PASSWORD` from env, or generating a one-time console credential if unset).

4. **Run the development server:**

   ```bash
   npm run dev
   ```

   Open [http://localhost:3000](http://localhost:3000) for the public site, or [http://localhost:3000/admin/login](http://localhost:3000/admin/login) for the newsroom CMS.

## Available Scripts

- `npm run dev` — Start Next.js development server
- `npm run build` / `npx next build --webpack` — Create production build
- `npm run start` — Start production server
- `npm run db:check` — Verify MongoDB connection against `_dev`/`_test`
- `npm run db:seed` — Idempotently seed MongoDB categories, settings, and super admin (refuses if users exist unless `--force` is passed; never overwrites existing credentials)
- `npm run admin:reset` — Dry-run create/reset of the `super_admin` user from `ADMIN_SEED_EMAIL` + `ADMIN_SEED_PASSWORD` (`>= 12` chars, bcrypt cost 12; pass `--confirm` to apply)
- `npm run db:backup` — Export all MongoDB collections to `backups/` JSON before destructive operations
- `npm run db:purge-demo` — Dry-run purge of demo data (pass `-- --confirm [--i-know-this-is-production]` to delete)
- `node scripts/sample-videos.mjs` — Add or remove `[TEST]` YouTube videos in Originals (`--urls "<u1>,<u2>"` or `--remove`, dry-run by default; pass `--confirm [--i-know-this-is-production]` to apply)
- `node scripts/fix-revisions.mjs` — Backfill null/missing revision versions and repair unique index (`--confirm` to apply)
- `node scripts/reset-views.mjs` — Reset view counts back to `0` (`--confirm [--slug <slug>]` to apply)
- `node scripts/migrate-uploads.mjs` — Migrate local `public/uploads/` images to Cloudinary or Vercel Blob and rewrite MongoDB URLs without deleting local files (`--confirm` to run)
- `node scripts/migrate-bilingual.mjs` — Dry-run idempotent migration backfilling `translations.hi` & `displayMode` (pass `--confirm [--i-know-this-is-production]` to apply)
- `node scripts/backfill-media.mjs` — Dry-run scan creating missing `Media` documents for existing article, author, category, show, video, and setting image URLs (`--confirm` to apply)
- `node scripts/dedupe-authors.mjs` — Dry-run merge of duplicate author documents, updating article references safely before removing zero-reference duplicates and ensuring unique `slug` index (`--confirm` to apply)
- `npm run lint` — Run ESLint
- `npm run typecheck` — Run TypeScript compiler check (`tsc --noEmit`)
- `npm test` — Run all Vitest unit, DB model, and API suites (uses `mongodb-memory-server`)
- `npm run test:api` — Run DB & backend API integration tests only
- `npm run test:e2e` — Run Playwright end-to-end admin CMS & bilingual workflow smoke tests against an isolated test DB (`playwright.config.ts`, `e2e/admin.spec.ts`)
- `npm run format` / `npm run format:check` — Format or check code with Prettier

## Swapping Storage & Deploying to Production

- **Media Storage (`src/server/services/storage.ts`):** `getStorageProvider()` supports four drivers behind `StorageProvider` via `STORAGE_PROVIDER` (or `STORAGE_DRIVER`):
  - `local` (default dev/EC2): writes WebP/AVIF/thumbnail assets to `UPLOAD_DIR/YYYY/MM/` (defaults to `public/uploads`, served via `/uploads/[...path]`). On Vercel (`VERCEL` env set), local disk writes are blocked cleanly so missing Cloudinary env vars never throw raw `ENOENT` errors.
  - `blob`: set `STORAGE_PROVIDER=blob` and `BLOB_READ_WRITE_TOKEN` (Vercel Storage -> Blob). Uses `@vercel/blob` public CDN; EXIF/GPS tags are stripped automatically by Sharp before upload. Client compression targets < 2 MB; post-compression server cap defaults to `UPLOAD_MAX_MB=8`.
  - `cloudinary` (recommended for low-storage production): set `STORAGE_PROVIDER=cloudinary`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, and optional `CLOUDINARY_FOLDER` (default `khabar-by-genz`). Client-side Web Worker optimization compresses up to 40 MB raw images (JPG/PNG/WebP/AVIF/HEIC) under 2 MB before upload. Server-side uses signed `upload_stream`, resizes before upload (`cover <= 1920px`, `body <= 1600px`, `avatar = 400x400`), strips EXIF, converts opaque images to WebP ~80 quality (keeping PNG only when alpha transparency is present), rejects animated GIFs > 3 MB, deduplicates via SHA-256 hash against the `Media` collection, serves fixed widths (`320, 640, 960, 1280, 1600`) with `f_auto,q_auto,c_limit` via a custom Next image loader, and generates `1200x630` OG URLs via transformation.
  - Maintenance CLI (`fix-image-alts.mjs`): `node scripts/fix-image-alts.mjs` (dry-run by default; pass `--confirm` plus `--i-know-this-is-production` for live DBs) replaces filename-style alt texts (`WhatsApp Image`, `IMG_`, `.jpg`, etc.) using caption or headline without modifying real alt text.
  - `r2`: set `STORAGE_PROVIDER=r2`, `R2_ENDPOINT`, `R2_BUCKET`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_PUBLIC_BASE_URL`, and optional `R2_REGION=auto` (AWS SigV4 compatible with Cloudflare R2 & S3).
- **Production Database Safety:** If `MONGODB_URI` is missing or unreachable, public queries log a server warning/error and render clean empty or unavailable states (never fake/demo articles). Ensure your host/Vercel egress IPs are whitelisted in MongoDB Atlas Network Access.
- **Scheduled Publishing & Vercel Hobby Cron (`vercel.json`):** Public queries filter `{ status: "published", publishedAt: { $lte: new Date() } }` combined with short `cacheLife` (`60s` revalidate), so scheduled articles remain 404 / hidden until their exact scheduled UTC timestamp and go live on time automatically without requiring frequent background jobs. `vercel.json` configures Vercel's daily Hobby cron hitting `/api/cron/publish-scheduled` with `CRON_SECRET`; if you also want the database `status` flipped from `scheduled` to `published` within ~5 minutes on Vercel Hobby, add a free external pinger (e.g. cron-job.org or GitHub Actions) calling `GET/POST https://<domain>/api/cron/publish-scheduled` with `Authorization: Bearer <CRON_SECRET>`.
- **External APIs / Read Replicas:** Public reads flow through `articlesRepository` (`src/services/articles.repository.ts`) and Next 16 tagged caches (`src/services/cachedContent.ts`). To point public reads or search to an external headless API or Atlas Search index, swap the `ArticleRepository` implementation injected in `createArticleRepository()`.
