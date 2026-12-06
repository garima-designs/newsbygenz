# Editorial Media Credits

## Mockup-Derived Demo Assets (Temporary Pre-CMS Layer)

- **`public/mock/cards/*.{webp,avif}` (34 article card thumbnails & `thumb` variants)** and **`public/mock/shows/*.{webp,avif}` (5 show poster artworks)**:
  - Cropped locally from project design reference sheets under `docs/design-reference/*.png` (`section-latest-news.png`, `section-politicq.png`, `section-genz.png`, `section-samajik-vibe.png`, `section-hisaab-kitaab.png`, `section-hustle.png`, and `section-shows.png`), upscaled 2x via Lanczos3 with mild sharpening (`scripts/extract-reference-cards.mjs`).
  - **Status:** Demo mockup-derived assets only — scheduled to be replaced by editorial uploads stored in **Supabase Storage** during the CMS integration milestone.
- **Hero & Originals Photography (`public/mock/articles/*-hero.{webp,avif}`, `public/mock/videos/*.{webp,avif}`, `public/mock/authors/*.{webp,avif}`):**
  - Open-licensed Wikimedia Commons assets cropped and optimized locally with `sharp` (full attribution table preserved in [`public/mock/CREDITS.md`](file:///e:/khabar-by-genz/public/mock/CREDITS.md)).
  - Note: Hero (`hero-dark.png` / `hero-light.png`) and Originals (`section-originals.png`) photos were kept on local Wikimedia 16:9 imagery because the design mockups bake text/UI chrome directly over those full-bleed photo layers.
