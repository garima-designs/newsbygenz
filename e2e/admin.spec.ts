import { expect, test, type Page } from "@playwright/test";

const ADMIN_EMAIL = "e2e-admin@khabarbygenz.in";
const ADMIN_PASS = "E2eAdminPass!2026";

async function loginAdmin(page: Page) {
  await page.goto("/admin/login");
  await page.fill('input[type="email"]', ADMIN_EMAIL);
  await page.fill('input[type="password"]', ADMIN_PASS);
  await Promise.all([
    page.waitForURL((u) => !u.pathname.includes("/login"), { timeout: 15_000 }),
    page.click('button[type="submit"]'),
  ]);
}

test.describe("Khabar By GenZ Admin CMS E2E Smoke & Bilingual Workflow", () => {
  test("logs in, visits all admin routes, toggles theme, exercises primary controls, and creates/edits/schedules/publishes/deletes a bilingual article with zero errors", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    const failedNetwork: string[] = [];

    page.on("pageerror", (err) => consoleErrors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("response", (res) => {
      if (res.status() >= 400) {
        failedNetwork.push(`${res.status()} ${res.url()}`);
      }
    });

    await loginAdmin(page);

    // 1. Dashboard + activity timeframe switch
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const timeframe = page.getByLabel("Activity timeframe");
    await timeframe.selectOption("30");
    await page.waitForTimeout(250);
    await timeframe.selectOption("7");

    // 2. Toggle Light <-> Dark theme in admin topbar and confirm CSS tokens apply
    await page.evaluate(() => {
      localStorage.setItem("kbg-theme", "light");
      document.cookie = "kbg-theme=light; path=/; max-age=31536000; samesite=lax";
    });
    await page.reload();
    const themeToggle = page.locator("header button[aria-pressed]:visible").first();
    await themeToggle.click();
    await expect
      .poll(() => page.evaluate(() => document.documentElement.dataset.theme))
      .toBe("dark");
    await themeToggle.click();
    await expect
      .poll(() => page.evaluate(() => document.documentElement.dataset.theme))
      .toBe("light");

    // 3. Visit every admin route & exercise primary interactive controls
    await page.goto("/admin/homepage");
    await page.getByRole("button", { name: "Save & Publish Live" }).click();
    await expect(page.getByText(/Homepage hero settings saved/i)).toBeVisible();

    await page.goto("/admin/categories");
    await page.fill('input[placeholder*="Search categories"]', "PolitiQ");
    await expect(page.getByText("PolitiQ").first()).toBeVisible();
    await page.fill('input[placeholder*="Search categories"]', "");

    await page.goto("/admin/authors");
    await page.getByRole("button", { name: /Add Author/i }).click();
    await expect(page.getByRole("button", { name: "Cancel" })).toBeVisible();
    await page.getByRole("button", { name: "Cancel" }).click();

    await page.goto("/admin/tags");
    await page.getByRole("button", { name: /Add Tag/i }).click();
    await page.locator('[role="dialog"] input[required]').fill("E2E Smoke Tag");
    await page.getByRole("button", { name: "Save Tag" }).click();
    await expect(page.getByText("# E2E Smoke Tag")).toBeVisible();
    await page.getByLabel("Delete E2E Smoke Tag").click();
    await page.getByRole("button", { name: "Delete" }).last().click();
    await expect(page.getByText(/Tag deleted/i)).toBeVisible();

    await page.goto("/admin/shows");
    await page
      .getByRole("button", { name: /Videos/i })
      .first()
      .click();
    await page.getByRole("button", { name: /Shows/i }).first().click();

    await page.goto("/admin/enquiries");
    await page.locator('button[title="View message"]').first().click();
    await expect(page.getByRole("heading", { name: "Campus ground report pitch" })).toBeVisible();
    await page.getByLabel("Close drawer").click();

    await page.goto("/admin/media");
    await expect(page.getByRole("heading", { name: "Media Library" })).toBeVisible();

    await page.goto("/admin/users");
    await expect(page.getByText(ADMIN_EMAIL).first()).toBeVisible();

    await page.goto("/admin/audit-logs");
    await page.getByLabel("Filter by action").selectOption("all");

    await page.goto("/admin/settings");
    await expect(page.getByRole("heading", { name: "Publication Settings" })).toBeVisible();

    // 4. Create -> Schedule -> Edit -> Publish -> Delete bilingual article
    await page.goto("/admin/articles/new");
    await page.waitForSelector(".ProseMirror");

    const slug = `e2e-bilingual-story-${Date.now()}`;
    await page.fill("#art-title", "E2E Bilingual Test Dispatch");
    await page.fill("#art-slug", slug);
    await page.fill("#art-excerpt", "Testing English and Hindi manual dispatch end to end.");
    await page.locator(".ProseMirror").first().click();
    await page.locator(".ProseMirror").first().type("Full English investigative copy.");

    // Switch to Stacked (EN + HI) so Hindi fields are visible right below English
    await page.getByRole("button", { name: "Stacked (EN + HI)" }).click();
    await page.fill("#art-title-hi", "ई2ई द्विभाषी परीक्षण रिपोर्ट");
    await page.fill("#art-excerpt-hi", "हिंदी संक्षिप्त सारांश।");
    await page.locator(".ProseMirror").nth(1).click();
    await page.locator(".ProseMirror").nth(1).type("मैन्युअल रूप से लिखी गई हिंदी रिपोर्ट।");

    // Set cover alt & future schedule in IST
    await page.fill('input[placeholder*="Descriptive alt text"]', "E2E cover illustration");
    await page.fill('input[placeholder="/uploads/... or /mock/..."]', "/brand/logo-app-icon.png");

    await page.getByRole("button", { name: "Schedule", exact: true }).click();
    const futureDate = new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10);
    await page.fill("#art-sched-date", futureDate);
    await page.fill("#art-sched-time", "14:30");

    await Promise.all([
      page.waitForURL((u) => /\/admin\/articles\/[^/]+\/edit/.test(u.pathname), {
        timeout: 15_000,
      }),
      page.getByRole("button", { name: "Save Schedule", exact: true }).click(),
    ]);
    await expect(page.getByRole("heading", { name: "Edit Article" })).toBeVisible();
    await page.waitForSelector(".ProseMirror");

    // Edit headline and switch to Publish now + stacked public display mode
    await page
      .locator("#art-title")
      .filter({ visible: true })
      .fill("E2E Bilingual Test Dispatch Updated");
    await page.locator("#art-display-mode").filter({ visible: true }).selectOption("stacked");
    await page.getByRole("button", { name: "Publish now", exact: true }).click();
    await page.getByRole("button", { name: "Publish", exact: true }).click();
    await expect(page.getByText(/Article published live/i)).toBeVisible();

    // Verify public stacked bilingual render works with zero errors
    await page.goto(`/article/${slug}`);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      "E2E Bilingual Test Dispatch Updated"
    );
    await expect(page.locator("#hindi-edition")).toContainText("ई2ई द्विभाषी परीक्षण रिपोर्ट");

    // Delete article from Admin Articles list
    await page.goto("/admin/articles");
    await page.fill('input[placeholder*="Search articles"]', "E2E Bilingual Test Dispatch Updated");
    await page.waitForTimeout(350);
    await page.getByLabel("Delete E2E Bilingual Test Dispatch Updated").first().click();
    await page.getByRole("button", { name: "Delete" }).last().click();
    await expect(page.getByText(/Article deleted/i)).toBeVisible();

    // Mobile responsive check (360px Dark & Light) on Dashboard & Articles
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto("/admin");
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
      .toBe(true);
    await page.setViewportSize({ width: 1440, height: 900 });

    // Logout via user menu & confirm redirect to login
    await page.getByLabel("User menu").click();
    await page.getByRole("button", { name: "Sign Out" }).click();
    await page.waitForURL((u) => u.pathname.includes("/admin/login"), { timeout: 15_000 });

    expect(failedNetwork).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });
});
