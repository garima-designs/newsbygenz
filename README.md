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
- `npm run db:seed` — Idempotently seed MongoDB collections (`_dev`/`_test` only)
- `npm run lint` — Run ESLint
- `npm run typecheck` — Run TypeScript compiler check (`tsc --noEmit`)
- `npm test` — Run all Vitest unit, DB model, and API suites (uses `mongodb-memory-server`)
- `npm run test:api` — Run DB & backend API integration tests only
- `npm run format` / `npm run format:check` — Format or check code with Prettier

## Swapping Storage & Deploying to Production

- **Media Storage (`src/server/services/storage.ts`):** `getStorageProvider()` supports three drivers behind `StorageProvider`:
  - `local` (default dev): writes WebP/AVIF/thumbnail assets to `public/uploads/YYYY/MM/` (served via `/uploads/[...path]`).
  - `cloudinary`: set `STORAGE_DRIVER=cloudinary`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, and optional `CLOUDINARY_FOLDER`.
  - `r2`: set `STORAGE_DRIVER=r2`, `R2_ENDPOINT`, `R2_BUCKET`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_PUBLIC_BASE_URL`, and optional `R2_REGION=auto` (AWS SigV4 compatible with Cloudflare R2 & S3).
- **Production Database Safety:** In `NODE_ENV=production` runtime, if `MONGODB_URI` is configured and fails, queries fail loudly instead of masking real outages with mock data (`ALLOW_MOCK_FALLBACK=true` can override temporarily during setup). Ensure your host/Vercel egress IPs are whitelisted in MongoDB Atlas Network Access.
- **External APIs / Read Replicas:** Public reads flow through `articlesRepository` (`src/services/articles.repository.ts`) and Next 16 tagged caches (`src/services/cachedContent.ts`). To point public reads or search to an external headless API or Atlas Search index, swap the `ArticleRepository` implementation injected in `createArticleRepository()`.
