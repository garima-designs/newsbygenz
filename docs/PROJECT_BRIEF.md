# Khabar By GenZ — Project Brief & Architecture Specification

> **Status:** Step 1 Foundation & Design Analysis  
> **Brand Tagline:** *BOLD. HONEST. UNAPOLOGETICALLY GENZ.*  
> **Reference Sources:** `docs/BRAND_GUIDELINES.pdf` (v1.0–1.1) and `docs/design-reference/*.png`

---

## 1. Brand Identity

### 1.1 Color Palette (`docs/BRAND_GUIDELINES.pdf`, p. 4 & p. 10)

| Token Name | Hex | Role & Usage |
|---|---|---|
| **Primary Blue** | `#294B9F` | Brand trust & authority; active category pills, active pagination buttons, `GenZ` wordmark, app icon background, PoliticQ sub-topic labels. |
| **Accent Red** | `#E6242D` | Urgency & youth energy; `Subscribe now` CTA, section/category underlines, italic hero highlight word, `खबर` banner, microphone flag. |
| **Brand Yellow** | `#FFD21F` | Editorial highlight accent, pull-quote marks, social graphic emphasis. |
| **Pure White** | `#FFFFFF` | Light theme primary surface, high-contrast dark theme headlines, pill badge fills. |

All UI surfaces, borders, text hierarchy, and glassmorphism overlays must derive from semantic CSS variables in `src/styles/tokens.css` supporting both **Light** and **Dark** themes seamlessly.

### 1.2 Typography (`docs/BRAND_GUIDELINES.pdf`, p. 5–6 & p. 10)

The Brand Guidelines specify four complementary typefaces; in the web application we load the three core Google Fonts via `next/font/google` and expose them as CSS variables:

| Role | Brand Guideline Font(s) | Web Font Selection & CSS Variable | Usage |
|---|---|---|---|
| **Headlines / Display** | `Anton` (Headings) / `Bebas Neue` (Display) | `Anton` (`--font-display`) & `Bebas_Neue` optional fallback | Hero mega-headlines, `SHOWS`, `Latest News`, `PoliticQ` section titles. Note: `Anton` supports both uppercase (`SHOWS`, Hero) and mixed-case (`Latest News`, `PoliticQ`) condensed titles seen in the mockups. |
| **Sub-headings** | `League Spartan` | `League_Spartan` (`--font-heading`) | Article card titles, hero side-card titles, category labels, navigation items, button labels. |
| **Body & UI** | `DM Sans` | `DM_Sans` (`--font-sans`) | Article excerpts, section subtitles, timestamps, read-time metadata, weather/search UI. |

### 1.3 Logo Variants & Usage (`docs/BRAND_GUIDELINES.pdf`, p. 3 & `public/brand/`)

| File | Description | Where Used |
|---|---|---|
| `public/brand/logo-primary.png` | Stacked lockup: red `खबर` banner + mic, `By`, slanted blue `GenZ` below | Splash/hero brand features, About page, vertical promo placements |
| `public/brand/logo-horizontal.png` | Single-line horizontal lockup | Main site header/navbar (centered) and footer |
| `public/brand/logo-app-icon.png` | `#294B9F` rounded square with white `GenZ` & red `खबर` + mic | Favicon, Apple touch icon, PWA icon, social avatars |
| `public/brand/mark-mic.png` | Hand holding broadcast mic with lightning bolt & 3-ray flash burst | Compact badge, loading indicator, decorative editorial mark |
| `public/brand/mark-khabar.png` | Red `खबर` banner + mic only | Regional/Hindi edition markers, compact square lockups |
| `public/brand/wordmark-genz.png` | Blue `GenZ` wordmark with red offset shadow | Sub-brand headers, GenZ section accents |

> **Implementation Note:** In `logo-horizontal.png`, the `"By"` text is dark; on Dark theme headers, ensure sufficient visual legibility (e.g., subtle soft halo/pill or theme-aware SVG/wrapper treatment) without altering brand colors.

### 1.4 Graphic Language (`docs/BRAND_GUIDELINES.pdf`, p. 7–9)

- **Signature Motifs:** Hand-held broadcast microphones, 3-ray news flash bursts (red/blue), thick `#E6242D` horizontal underlines beneath section/category labels, vertical pipe editorial dividers (`|`), rounded pill badges, and high-contrast tight editorial photography.
- **Photography Direction:** Bold, high-contrast, youth-driven editorial crops; real stories and faces, overlaid with smooth dark/light atmospheric vignettes when serving as hero backdrops.

---

## 2. Hero Section Analysis (`hero-dark.png` & `hero-light.png`)

The hero must **automatically re-render in the exact same layout, font, size, and spacing** whenever editors add or rotate featured articles.

### 2.1 Top Header Bar
- **Dimensions:** `~68–72px` height, centered container (`max-w-[1440px]`), horizontal padding `24px–40px`.
- **Left Cluster:**
  - Menu button (`40×40px`, `10px–12px` radius, glass surface + `1px` border).
  - Dynamic date string (e.g., `Mon, Nov 30, 2026` — **always dynamically computed**, never hardcoded).
  - Vertical `1px` divider (`h-4`).
  - Live weather widget: condition icon + temperature (`24°C`) + city (`Mohali`).
- **Center:** `logo-horizontal.png` (`~165–185px` wide).
- **Right Cluster:**
  - Search pill input (`Search news, topics...`, `~190–220px` wide, `38px–40px` height, `rounded-full`, magnifying glass icon).
  - Language selector pill (`EN ▾` with globe icon).
  - Theme toggle (Light / Dark) integrated cleanly alongside header utilities.
  - Primary CTA button: `Subscribe now` (`#E6242D` fill, white bold text, `rounded-full`, `38px–40px` height, `px-5`).

### 2.2 Glass Category Pill Navigation
- **Container:** Full-width rounded-full glass bar (`~52–56px` height, `mt-3` below header, `backdrop-blur-md`, `1px` translucent border, subtle shadow).
- **Categories (7 items separated by `1px` vertical dividers):**
  1. `PolitiQ`
  2. `Social Circuit`
  3. `Samaj Central`
  4. `Hisaab Kitaab`
  5. `Hustle`
  6. `The Desi Archive`
  7. `Sports Zila`
- **Active State:** `#294B9F` pill fill, `#FFFFFF` semibold text, `rounded-full`, `px-6 py-2`.
- **Responsive:** Horizontal scroll with hidden scrollbar on mobile/tablet so pills never wrap or clip.

### 2.3 Hero Split Layout & Background Treatment
- **Background Treatment:** Full-bleed featured article image (`object-cover`) spanning behind header, category bar, and hero grid.
  - **Dark Theme (`hero-dark.png`):** Deep navy-black edge vignette (`#060B17` / `rgba(6, 11, 23, 0.85)`) on left and right sides fading smoothly over the subject center and transitioning into `#060B17` at the bottom.
  - **Light Theme (`hero-light.png`):** Crisp light mist/frost vignette (`rgba(244, 246, 250, 0.88)`) behind left typography and right cards while keeping the subject sharp in the center.
- **Left Column (`~44%` desktop width):**
  - **Category Eyebrow:** Uppercase label (`POLITIQ`, `13px`, `tracking-[0.08em]`, bold) with a `48px × 3px` `#E6242D` underline (`mt-1.5`).
  - **Mega Display Headline:** Uppercase condensed display (`clamp(2.75rem, 5.2vw, 5rem)` / `~44px–80px`, line-height `0.96`). Supports **one highlighted keyword** rendered in **italic `#E6242D`** (e.g., *`HUGE`*).
  - **Metadata Row:** `10 MIN READ` (`12px` uppercase bold) + `1px` vertical divider + `28px` circular author avatar + `BY <AUTHOR>` (`12px` uppercase bold).
  - **Story Pagination (`1–4`):** Four `36×36px` rounded-square buttons (`rounded-[10px]`, `gap-2.5`). Active index uses `#294B9F` fill + white text; inactive indices use translucent glass surface + `1px` border.
  - **`NEXT` Preview Card:** Positioned below pagination (`mt-8`): uppercase `NEXT` micro-label (`11px` bold) above a glass horizontal card (`max-w-[370px]`, `rounded-2xl`, `p-3`, `backdrop-blur-md`, `1px` border, shadow) with a `100×64px` (`rounded-[10px]`) thumbnail + 2-line title + read-time label.
- **Right Column (`~32%` / `360–400px` desktop width):**
  - Vertical stack (`gap-3.5`) of **1 Large Top Card** + **2 Compact Bottom Cards** (`rounded-[20px]`, `backdrop-blur-md`, `1px` border, soft elevation shadow):
    - **Large Card:** `16:9` rounded thumbnail (`rounded-xl`), `18px–20px` bold 2-line title (`League Spartan`), 3-line excerpt (`13px–14px` `DM Sans`), `X MIN READ` footer.
    - **Compact Cards (×2):** Horizontal layout with left `108×68px` (`rounded-[10px]`) thumbnail, subtle vertical divider/gap, right `15px–16px` bold 2-line title + `X MIN READ` footer.

### 2.4 Type Scale, Spacing & Radii Reference

| Element | Size | Weight / Font | Line Height |
|---|---|---|---|
| Hero Headline | `44px–80px` (`clamp`) | Display Condensed (`Anton`) | `0.96` |
| Section Heading | `32px–44px` | Display Condensed (`Anton`) | `1.05` |
| Hero Large Card Title | `18px–20px` | `700` (`League Spartan`) | `1.2` |
| Article Card / Compact Title | `15px–17px` | `700` (`League Spartan`) | `1.25` |
| Section Subtitle / Excerpt | `13px–16px` | `400` (`DM Sans`) | `1.45` |
| Category Pills / Meta / Read Time | `11px–13px` | `600–700` (`DM Sans`) | `1.2` |

- **Radii:** Pills `9999px` · Hero/Article Cards `16px–20px` · Thumbnails/Pagination `8px–12px`
- **Shadows:** Soft ambient elevation on light glass (`0 12px 32px rgba(15, 23, 42, 0.08)`); deep translucent depth on dark glass (`0 16px 40px rgba(0, 0, 0, 0.45)`).

---

## 3. Content Section Analysis

### 3.1 `Latest News` (`section-latest-news.png`)
- **Section Header:** `Latest News` condensed display title (`~34px`) with `#E6242D` underline (`56px × 4px`) + vertical pipe `|` + muted subtitle (`"Top stories and fresh updates from India and around the world."`).
- **Cards:** Multi-card horizontal row/carousel (`gap-4`, `rounded-2xl`, `1px` glass/surface border):
  - Top `16:10` cover image (`rounded-t-2xl`).
  - Overlapping category pill (`POLITIQ`, `HUSTLE`, `SAMAJ CENTRAL`, `THE DESI ARCHIVE`, `SPORTS ZILA`, `SOCIAL CIRCUIT`) anchored across the image bottom edge (`bg-white text-[#294B9F] rounded-full px-3.5 py-1 text-[11px] font-bold tracking-wide shadow-sm`).
  - Bold 3-line headline (`line-clamp-3`, ensuring clean truncation with no edge clipping).
  - Bottom `X MIN READ` metadata (`11px–12px`, muted uppercase).

### 3.2 `PoliticQ` (`section-politicq.png`)
- **Section Header:** `PoliticQ` condensed display title with `#E6242D` underline + `|` + `"Politics, policy, and power — simplified for a new generation."`
- **Cards:** Matches `Latest News` card geometry and spacing, but category pills display **PoliticQ sub-topics** (`GOVERNANCE`, `PARLIAMENT`, `DIPLOMACY`, `ELECTIONS`, `LEGAL`, `POLICY`).

### 3.3 `Shows` (`section-shows.png`)
- **Layout:** Asymmetric 2-column section:
  - **Left Column (`~24%`):** Large uppercase `SHOWS` display heading + `#E6242D` underline (`56px × 4px`) + 3-line intro (`"Original shows, real conversations, and new perspectives."`).
  - **Right Column (`~76%`):** Horizontal carousel of tall vertical poster cards (`aspect-[3/4.6]`, `rounded-2xl`, `1px` subtle border, bottom dark gradient overlay, bold white stacked show title at bottom-left: e.g., *Bro, Simple Bol*, *Netaji, Just Listen*, *Virasat Flashback*, *Aaj Ka Main Character*, *Lowkey Awaaz*).
- **Carousel Controls (centered below posters):**
  - Previous circular arrow button (`<`, `38×38px`, `rounded-full`, `1px` border).
  - 5 pagination indicator dots (active dot in `#294B9F`, inactive dots muted).
  - Next circular arrow button (`>`).

---

## 4. Known Mockup Issues (Do NOT Copy)

1. **AI-Generated Placeholder Typos:**
   - Excerpt gibberish in `hero-dark.png` and `hero-light.png` (*`"my enter soul, like biese swert mornings of spring"`*).
   - Garbled clothing text (*`"YTLLAUG"`, `"SIGGGORE"`*) and repeated dummy titles (*`"The response has been huge"`* duplicated across every hero card).
   - **Fix:** Use realistic, proofread editorial mock data in `src/data/mock/` with unique titles, authors, excerpts, and read times.
2. **Hardcoded & Inconsistent Dates:**
   - `hero-dark.png` displays `Tue, Nov 24, 2026` while `hero-light.png` displays `Sunday, November 24, 2026` (conflicting day-of-week).
   - **Fix:** Header date **must be dynamically generated** from the current date/time with consistent formatting and hydration-safe rendering.
3. **Edge-Clipped Text in Carousel:**
   - `section-latest-news.png` clips `"Campus Sustainabi..."` at the viewport edge.
   - **Fix:** Enforce proper horizontal scroll container padding, card widths, and `line-clamp-3` ellipsis handling.

---

## 5. Real-Time Weather Specification

- **Visitor-Centric Behavior:** Weather is always resolved for the **visitor's current location** (e.g., a visitor in Noida sees Noida's weather; a visitor in Mohali sees Mohali's).
- **Location Resolution Order:**
  1. **Browser Geolocation API:** `navigator.geolocation.getCurrentPosition` with a `5s` timeout and low accuracy (`enableHighAccuracy: false`).
  2. **Server-Side IP Geolocation (Fallback):** If browser geolocation is denied, unavailable, or times out, `GET /api/weather` performs a server-side IP lookup — reading hosting geo headers when present (e.g., `x-vercel-ip-latitude`, `x-vercel-ip-longitude`, `x-vercel-ip-city`), otherwise querying a free IP geolocation service wrapped inside `src/services/weather.service.ts` so it can be swapped cleanly.
  3. **Final Environment Fallback:** `WEATHER_DEFAULT_CITY=Mohali`, `WEATHER_DEFAULT_LAT=30.7046`, `WEATHER_DEFAULT_LON=76.7179` (Mohali, Punjab, India).
- **Provider & Abstraction (`src/services/weather.service.ts`):**
  - Provider logic must be abstracted behind a `WeatherProvider` interface in `src/services/weather.service.ts` so the weather vendor can be swapped later without modifying UI components.
  - Initial implementation uses **OpenWeatherMap** with a single server-side `OPENWEATHER_API_KEY`:
    - **Current Weather API** (`/data/2.5/weather`, `units=metric`) for temperature, condition, and icon code.
    - **Reverse Geocoding API** (`/geo/1.0/reverse`) to resolve a clean city name from `lat`/`lon`.
- **Client Caching & Refresh (`src/features/weather/`):**
  - Cache the resolved coordinates and city name in `localStorage` for **30 minutes** to avoid repeated browser geolocation prompts across page loads.
  - Refresh weather data every **10 minutes** while the tab remains open.
- **Privacy & Security:**
  - Round client coordinates to **2 decimal places** before sending to `/api/weather` (protects visitor precision and improves cache hit rates).
  - **Never store or log** visitor coordinates on the server.
  - Strictly validate `lat` (`-90` to `90`) and `lon` (`-180` to `180`) as finite numbers on the server.
  - **Never expose `OPENWEATHER_API_KEY` to the client** (server-only env var; all upstream calls run in `src/app/api/weather/route.ts` / `src/services/weather.service.ts`).
- **UI States:**
  - Loading skeleton
  - `"Locating..."` state while resolving coordinates
  - Success state: weather icon + rounded temperature (`°C`) + city name
  - Error / unavailable state: show city name only or hide gracefully
  - Future enhancement: compact `"Change location"` control in the header readout.

---

## 6. Engineering & Architecture Rules

1. **TypeScript Strict Mode:** `"strict": true` in `tsconfig.json`; no `any`; strongly typed domain models in `src/types/`.
2. **Feature-Based Architecture:**
   - `src/app/` — Next.js App Router pages and API route handlers only (thin wrappers).
   - `src/components/ui/` — Theme-aware reusable primitives (buttons, pills, cards, icons).
   - `src/components/layout/` — Header, navigation, footer shells.
   - `src/components/brand/` — Logo and brand mark components.
   - `src/features/{hero,weather,articles,shows}/` — Cohesive feature modules.
   - `src/services/` — Server/data repositories (`articles.repository.ts`, `weather.service.ts`).
   - `src/lib/` — Utilities, constants, `site.config.ts`, `categories.config.ts`.
   - `src/data/mock/` — Clean editorial mock datasets.
   - `src/styles/` — `tokens.css` (design tokens) and `globals.css`.
3. **Zero Hardcoded Colors:** All colors, glass opacities, borders, shadows, and fonts must use CSS design tokens (`var(--...)`) with full Light & Dark mode support via `next-themes`.
4. **DRY & Reusable Components:** No duplicated card markup, formatting logic, or carousel controls across sections.
5. **Accessibility (WCAG AA):** Semantic landmarks, keyboard-focusable controls with visible focus rings, `>= 4.5:1` contrast in both Light and Dark themes, descriptive `alt` text, and `prefers-reduced-motion` support.
6. **Secrets Hygiene:** No secrets in `NEXT_PUBLIC_*` or client code; `.env*.local` excluded via `.gitignore`.
