import { test, expect } from "@playwright/test";

const VIEWPORTS = [
  { name: "mobile-360", width: 360, height: 800 },
  { name: "tablet-768", width: 768, height: 1024 },
  { name: "desktop-1440", width: 1440, height: 900 },
] as const;

const THEMES = ["light", "dark"] as const;

for (const theme of THEMES) {
  for (const vp of VIEWPORTS) {
    test(`homepage layout integrity (${theme}, ${vp.name})`, async ({ page }) => {
      const consoleErrors: string[] = [];
      page.on("pageerror", (err) => consoleErrors.push(err.message));
      page.on("console", (msg) => {
        if (msg.type() === "error" && !msg.text().includes("compute-pressure")) {
          consoleErrors.push(msg.text());
        }
      });

      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto("/?lang=en", { waitUntil: "domcontentloaded" });
      await page.waitForSelector("header");
      await page.evaluate(async (activeTheme) => {
        localStorage.setItem("kbg-theme", activeTheme);
        document.cookie = `kbg-theme=${activeTheme}; path=/; max-age=31536000; samesite=lax`;
        document.documentElement.dataset.theme = activeTheme;
        document.documentElement.classList.toggle("dark", activeTheme === "dark");
        document.documentElement.classList.toggle("light", activeTheme === "light");
        if (document.fonts?.ready) await document.fonts.ready;
      }, theme);

      const metrics = await page.evaluate(() => {
        const overflow = document.documentElement.scrollWidth > window.innerWidth;
        const clippedTargets = Array.from(document.querySelectorAll("h1, h2, h3, nav a")).filter(
          (el) => {
            const r = el.getBoundingClientRect();
            if (r.width === 0 || r.height === 0) return false;
            return el.scrollWidth > el.clientWidth + 2;
          }
        );

        return {
          overflow,
          clippedCount: clippedTargets.length,
        };
      });

      expect(metrics.overflow).toBe(false);
      expect(metrics.clippedCount).toBe(0);
      expect(consoleErrors).toEqual([]);
    });
  }
}
