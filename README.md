# Khabar By GenZ

**Bold. Honest. Unapologetically GenZ.**

Web application for **Khabar By GenZ**, a youth-focused digital newsroom featuring dynamic hero storytelling, category editions (`PolitiQ`, `Social Circuit`, `Samaj Central`, `Hisaab Kitaab`, `Hustle`, `The Desi Archive`, `Sports Zila`), original `Shows`, real-time geolocation weather, and full Light & Dark theme support.

## Tech Stack

- **Framework:** Next.js 16 (App Router, `src/` directory, `@/*` import alias)
- **Language:** TypeScript (`strict: true`)
- **Styling:** Tailwind CSS v4 + CSS Design Tokens (`src/styles/tokens.css`)
- **Theming:** `next-themes` (Light & Dark themes)
- **Fonts (`next/font/google`):** `Anton` (`--font-display`), `League Spartan` (`--font-heading`), `DM Sans` (`--font-sans`)
- **Tooling:** ESLint + Prettier (`prettier-plugin-tailwindcss`)

## Folder Structure

```text
docs/
  BRAND_GUIDELINES.pdf        # Official brand identity guidelines
  PROJECT_BRIEF.md            # Brand, hero, section, weather & engineering spec
  design-reference/           # Dark/Light hero & section reference mockups
public/
  brand/                      # Official logo & brand mark PNG assets
src/
  app/                        # App Router pages & API route handlers
    api/weather/route.ts      # Server-side OpenWeatherMap proxy placeholder
    layout.tsx                # Root layout with Google Fonts & ThemeProvider
    page.tsx                  # Home route placeholder
  components/
    brand/                    # Logo & brand graphic components
    layout/                   # Header, navigation, ThemeProvider, footer
    ui/                       # Reusable theme-aware UI primitives
  data/
    mock/                     # Editorial mock datasets
  features/
    articles/                 # Latest News & category feeds
    hero/                     # Dynamic featured hero carousel & side cards
    shows/                    # Original Shows carousel
    weather/                  # Client geolocation + header weather readout
  lib/                        # Utilities, constants, site & categories config
  services/                   # Data repositories & external API services
  styles/                     # Design tokens (tokens.css) & Tailwind entry (globals.css)
  types/                      # Strict TypeScript domain interfaces
```

## Getting Started

1. **Install dependencies:**

   ```bash
   npm install
   ```

2. **Configure environment variables:**

   Copy `.env.example` to `.env.local` (already scaffolded) and add your OpenWeatherMap API key:

   ```bash
   OPENWEATHER_API_KEY=your_key_here
   WEATHER_DEFAULT_CITY=Mohali
   WEATHER_DEFAULT_LAT=30.7046
   WEATHER_DEFAULT_LON=76.7179
   ```

3. **Run the development server:**

   ```bash
   npm run dev
   ```

   Open [http://localhost:3000](http://localhost:3000) in your browser.

## Available Scripts

- `npm run dev` — Start Next.js development server
- `npm run build` — Create production build
- `npm run start` — Start production server
- `npm run lint` — Run ESLint
- `npm run typecheck` — Run TypeScript compiler check (`tsc --noEmit`)
- `npm test` — Run Vitest unit tests
- `npm run format` — Format codebase with Prettier
- `npm run format:check` — Verify Prettier formatting

## Testing Real-Time Weather (Dev Only)

1. Ensure `OPENWEATHER_API_KEY` is set in `.env.local`.
2. To simulate visitor locations in Chrome: open **Chrome DevTools** → **More tools** → **Sensors** → **Location** override and test coordinates such as:
   - **Mohali:** `30.7046`, `76.7179`
   - **Noida:** `28.5700`, `77.3200`
   - **New Delhi:** `28.6139`, `77.2090`
3. Clear `localStorage` (`kbg:loc`) and `sessionStorage` (`kbg:loc-denied`) between location tests.
4. To test geolocation denial: set **Location unavailable** in Sensors (or block location permission in Site Settings) and reload — `/api/weather` falls back to IP headers / IP lookup and then to `WEATHER_DEFAULT_CITY` (`Mohali`).
