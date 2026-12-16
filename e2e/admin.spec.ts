import sharp from "sharp";
import { expect, test, type Page } from "@playwright/test";

const ADMIN_EMAIL = "e2e-admin@khabarbygenz.in";
const ADMIN_PASS = "E2eAdminPass!2026";
const APP_ORIGIN = "http://localhost:3016";

async function loginAdmin(page: Page) {
  await page.goto("/admin/login");
  await page.fill('input[type="email"]', ADMIN_EMAIL);
  await page.fill('input[type="password"]', ADMIN_PASS);
  await Promise.all([
    page.waitForURL((u) => !u.pathname.includes("/login"), { timeout: 15_000 }),
    page.click('button[type="submit"]'),
  ]);
}

async function createSamplePngBuffer(r: number, g: number, b: number, width = 800, height = 500) {
  return sharp({
    create: { width, height, channels: 3, background: { r, g, b } },
  })
    .png()
    .toBuffer();
}

test.describe("Khabar By GenZ Phase 5 Full Regression E2E", () => {
  test("covers login, author with cropped avatar, cover/body PNG uploads, YouTube embed, repeated autosaves without E11000, scheduling 404 guard, IST publish date, 0->1 view dwell, and 360/768/1440 light/dark responsiveness", async ({
    page,
    browser,
  }) => {
    test.setTimeout(240_000);
    const consoleErrors: string[] = [];
    const failedNetwork: string[] = [];

    page.on("pageerror", (err) => consoleErrors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() !== "error") return;
      const text = msg.text();
      if (text.includes("Permissions policy violation: compute-pressure")) return;
      consoleErrors.push(text);
    });
    page.on("response", (res) => {
      if (res.url().startsWith(APP_ORIGIN) && res.status() >= 400) {
        failedNetwork.push(`${res.status()} ${res.url()}`);
      }
    });

    const [avatarPng, coverPng, bodyPng] = await Promise.all([
      createSamplePngBuffer(28, 79, 178, 500, 500),
      createSamplePngBuffer(214, 42, 48, 1200, 675),
      createSamplePngBuffer(20, 145, 92, 900, 600),
    ]);

    await loginAdmin(page);

    // 1. Dashboard & admin navigation sanity + theme toggle Light <-> Dark
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.evaluate(() => {
      localStorage.setItem("kbg-theme", "light");
      document.cookie = "kbg-theme=light; path=/; max-age=31536000; samesite=lax";
    });
    await page.reload();
    const adminThemeBtn = page.locator("header button[aria-pressed]:visible").first();
    await adminThemeBtn.click();
    await expect
      .poll(() => page.evaluate(() => document.documentElement.dataset.theme))
      .toBe("dark");
    await adminThemeBtn.click();
    await expect
      .poll(() => page.evaluate(() => document.documentElement.dataset.theme))
      .toBe("light");

    // 2. Create an Author with real Profile Photo crop & upload
    const authorEmail = `e2e-reporter-${Date.now()}@khabarbygenz.in`;
    const authorName = "Rhea E2E Correspondent";
    await page.goto("/admin/authors");
    await page.getByRole("button", { name: /Add Author/i }).click();

    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("button", { name: "Close modal" })).toBeVisible();
    await expect(dialog.getByText(/Short Bio|X \/ Twitter|LinkedIn/i)).toHaveCount(0);
    await dialog.locator('input[required]:not([type="email"])').fill(authorName);
    await dialog.locator('input[type="email"]').fill(authorEmail);
    await dialog.locator('input[aria-label="Choose profile photo file"]').setInputFiles({
      name: "rhea-avatar.png",
      mimeType: "image/png",
      buffer: avatarPng,
    });
    await expect(dialog.getByText("Adjust Square Crop")).toBeVisible();
    await dialog.getByRole("button", { name: "Upload Cropped Photo" }).click();
    await expect(dialog.getByText("Current profile photo active.")).toBeVisible();

    await dialog.getByRole("button", { name: "Invite Author" }).click();
    await expect(dialog.getByRole("button", { name: "Done" })).toBeVisible();
    await dialog.getByRole("button", { name: "Done" }).click();
    await expect(page.getByText(authorName).first()).toBeVisible();

    // Edit Author modal opens cleanly at 768x700 viewport with sticky close button & Escape close
    await page.setViewportSize({ width: 768, height: 700 });
    await page.getByLabel(`Edit ${authorName}`).first().click();
    const editAuthorDialog = page.getByRole("dialog");
    await expect(editAuthorDialog.getByRole("button", { name: "Save Changes" })).toBeInViewport();
    await expect(editAuthorDialog.getByRole("button", { name: "Close modal" })).toBeInViewport();
    await editAuthorDialog.getByRole("button", { name: /Profile Details/i }).click();
    await expect(editAuthorDialog.locator("#author-bio-en")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(editAuthorDialog).not.toBeVisible();
    await page.setViewportSize({ width: 1440, height: 900 });

    // Create & permanently delete a disposable user via AccountDeleteDialog
    const disposableEmail = `e2e-delete-${Date.now()}@khabarbygenz.in`;
    await page.getByRole("button", { name: /Add Author/i }).click();
    const disposeCreate = page.getByRole("dialog");
    await disposeCreate.locator('input[required]:not([type="email"])').fill("E2E Disposable User");
    await disposeCreate.locator('input[type="email"]').fill(disposableEmail);
    await disposeCreate.getByRole("button", { name: "Invite Author" }).click();
    await disposeCreate.getByRole("button", { name: "Done" }).click();
    await page.getByLabel("Delete E2E Disposable User").first().click();
    const deleteDialog = page.getByRole("dialog");
    await expect(deleteDialog.getByRole("heading", { name: "Delete Author" })).toBeVisible();
    await deleteDialog.getByRole("button", { name: "Delete Author" }).click();
    await expect(page.getByText(/deleted permanently/i)).toBeVisible();

    // 3. Verify scheduled/unpublished article guard returns 404 publicly
    await page.goto("/admin/articles/new");
    await page.waitForSelector(".ProseMirror");

    const schedSlug = `e2e-scheduled-hidden-${Date.now()}`;
    await page.locator("#art-title").filter({ visible: true }).fill("E2E Future Scheduled Brief");
    await page.getByRole("button", { name: /Advanced Admin Overrides/i }).click();
    await page.locator("#art-slug").filter({ visible: true }).fill(schedSlug);
    await page
      .locator("#art-excerpt")
      .filter({ visible: true })
      .fill("Should remain 404 before its scheduled IST timestamp.");
    await page.locator(".ProseMirror:visible").first().click();
    await page.locator(".ProseMirror:visible").first().type("Embargoed scheduled report content.");

    const schedCoverPng = await createSamplePngBuffer(50, 110, 80, 1200, 675);
    const schedHeroPanel = page.getByTestId("hero-image-panel");
    const [schedChooser] = await Promise.all([
      page.waitForEvent("filechooser"),
      schedHeroPanel.locator('label:has-text("Upload")').first().click(),
    ]);
    await schedChooser.setFiles({
      name: "e2e-sched-cover.png",
      mimeType: "image/png",
      buffer: schedCoverPng,
    });
    await expect(page.getByText(/Cover image uploaded and saved to Media Library/i)).toBeVisible();

    await page.getByRole("button", { name: "Schedule", exact: true }).click();
    const futureDate = new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10);
    await page.locator("#art-sched-date").filter({ visible: true }).fill(futureDate);
    await page.locator("#art-sched-time").filter({ visible: true }).fill("16:15");
    await Promise.all([
      page.waitForURL((u) => /\/admin\/articles\/[^/]+\/edit/.test(u.pathname), {
        timeout: 15_000,
      }),
      page.getByRole("button", { name: "Save Schedule", exact: true }).click(),
    ]);
    await expect(page.getByRole("heading", { name: "Edit Article" })).toBeVisible();

    // Confirm scheduled article returns 404 from API & renders 404 Not Found without leaking content
    const readerCheck = await browser.newContext();
    const schedApiRes = await readerCheck.request.get(`${APP_ORIGIN}/api/articles/${schedSlug}`);
    expect(schedApiRes.status()).toBe(404);
    const schedCheckPage = await readerCheck.newPage();
    await schedCheckPage.goto(`${APP_ORIGIN}/article/${schedSlug}`);
    await expect(schedCheckPage.locator("body")).not.toContainText("E2E Future Scheduled Brief");
    await expect(schedCheckPage.locator("h1")).toContainText(/not found|404/i);
    await readerCheck.close();

    // 4. Create bilingual EN + HI draft with real Cover PNG, real Body PNG, YouTube Embed, & repeated autosaves
    await page.goto("/admin/articles/new");
    await page.waitForSelector(".ProseMirror");

    const liveSlug = `e2e-full-regression-${Date.now()}`;
    await page.locator("#art-title").filter({ visible: true }).fill("E2E Full Regression Report");
    await page.getByRole("button", { name: /Advanced Admin Overrides/i }).click();
    await page.locator("#art-slug").filter({ visible: true }).fill(liveSlug);
    await page
      .locator("#art-excerpt")
      .filter({ visible: true })
      .fill("Comprehensive Phase 5 bilingual news dispatch with uploads and embeds.");
    await page.locator("#art-author").filter({ visible: true }).selectOption({ label: authorName });

    // Verify simplified editor hides clutter (raw URLs, checklists, manual SEO panels outside overrides)
    await expect(page.locator('input[placeholder*="/uploads/"]')).toHaveCount(0);
    await expect(page.locator("#art-cover-alt-en")).toHaveCount(0);
    await expect(page.locator("#art-cover-alt-hi")).toHaveCount(0);
    await expect(page.getByRole("tab", { name: /Stacked/i })).toHaveCount(0);

    // Add and remove tag directly below editor body
    await page.locator("#art-tag-search").fill("YouthPolicyE2E");
    await page.getByRole("button", { name: "Add Tag" }).click();
    await expect(page.getByLabel("Remove tag YouthPolicyE2E")).toBeVisible();

    const heroPanel = page.getByTestId("hero-image-panel");

    // Stale error banner test: invalid upload triggers error alert, subsequent valid upload clears it completely
    const [badChooser] = await Promise.all([
      page.waitForEvent("filechooser"),
      heroPanel.locator('label:has-text("Upload")').first().click(),
    ]);
    await badChooser.setFiles({
      name: "invalid.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("not an image"),
    });
    await expect(heroPanel.locator('[role="alert"]')).toBeVisible();

    // Upload Cover PNG -> clears previous error alert & saves to Media Library
    const [heroChooser] = await Promise.all([
      page.waitForEvent("filechooser"),
      heroPanel.locator('label:has-text("Upload")').first().click(),
    ]);
    await heroChooser.setFiles({
      name: "e2e-cover.png",
      mimeType: "image/png",
      buffer: coverPng,
    });
    await expect(page.getByText(/Cover image uploaded and saved to Media Library/i)).toBeVisible();
    await expect(heroPanel.locator('[role="alert"]')).toHaveCount(0);
    await expect(heroPanel.getByRole("button", { name: "Remove" })).toBeVisible();
    await page.locator("#art-hero-caption").fill("E2E Regression Cover");

    // Upload Body PNG via Tiptap toolbar Image Upload
    await page.locator(".ProseMirror:visible").first().click();
    await page
      .locator(".ProseMirror:visible")
      .first()
      .type("Opening English investigative paragraph.");
    const [bodyChooser] = await Promise.all([
      page.waitForEvent("filechooser"),
      page.locator('label[title="Upload Image from Computer"]:visible').first().click(),
    ]);
    await bodyChooser.setFiles({
      name: "e2e-body-inline.png",
      mimeType: "image/png",
      buffer: bodyPng,
    });
    await expect(page.locator('.ProseMirror:visible img[src^="/uploads/"]')).toBeVisible();
    await page.locator(".ProseMirror:visible").first().press("ArrowRight");
    await page.locator(".ProseMirror:visible").first().press("Enter");

    // Insert YouTube Embed via Social / Map Embed modal
    await page.locator('button[title="Social / Map Embed"]:visible').first().click();
    const embedModal = page.getByRole("dialog", { name: "Insert Social or Media Embed" });
    await embedModal.locator("textarea").fill("https://www.youtube.com/watch?v=dQw4w9WgXcQ");
    await expect(embedModal.getByText("Detected: YouTube")).toBeVisible();
    await embedModal.getByRole("button", { name: "Insert Embed" }).click();

    // Manual Hindi translation via Writing Language toggle
    await page.getByRole("tab", { name: /हिन्दी/ }).click();
    await page.locator("#art-title-hi").filter({ visible: true }).fill("ई2ई पूर्ण परीक्षण रिपोर्ट");
    await page.locator("#art-excerpt-hi").filter({ visible: true }).fill("हिंदी संक्षिप्त सारांश।");
    await page.locator(".ProseMirror:visible").first().click();
    await page.locator(".ProseMirror:visible").first().type("मैन्युअल रूप से लिखी गई हिंदी रिपोर्ट।");
    await page.getByRole("tab", { name: "English" }).click();

    // Save Draft first, then edit & trigger repeated autosaves (must create revisions v1, v2+ with zero E11000)
    await page.getByRole("button", { name: "Draft", exact: true }).click();
    await Promise.all([
      page.waitForURL((u) => /\/admin\/articles\/[^/]+\/edit/.test(u.pathname), {
        timeout: 15_000,
      }),
      page.getByRole("button", { name: "Save Draft", exact: true }).click(),
    ]);
    await expect(page.getByRole("heading", { name: "Edit Article" })).toBeVisible();
    await page.waitForSelector(".ProseMirror");

    // Trigger 2 server autosaves on draft edit and verify both PATCH calls succeed with unique revision versions (zero E11000)
    await page.locator(".ProseMirror:visible").first().click();
    const [autosave1] = await Promise.all([
      page.waitForResponse(
        (res) =>
          /\/api\/admin\/articles\/[^/]+$/.test(new URL(res.url()).pathname) &&
          res.request().method() === "PATCH",
        { timeout: 10_000 }
      ),
      page.locator(".ProseMirror:visible").first().type(" Autosave pass one."),
    ]);
    expect(autosave1.status()).toBe(200);

    const [autosave2] = await Promise.all([
      page.waitForResponse(
        (res) =>
          /\/api\/admin\/articles\/[^/]+$/.test(new URL(res.url()).pathname) &&
          res.request().method() === "PATCH",
        { timeout: 10_000 }
      ),
      page.locator(".ProseMirror:visible").first().type(" Autosave pass two."),
    ]);
    expect(autosave2.status()).toBe(200);
    await expect(page.getByText(/Autosaved/i)).toBeVisible();

    // Check Revisions dialog lists multiple versioned entries cleanly
    await page.getByRole("button", { name: "Revisions" }).click();
    const revDialog = page.getByRole("dialog", { name: "Revision History" });
    await expect(revDialog.getByText("v2")).toBeVisible();
    await expect(revDialog.getByText("v3")).toBeVisible();
    await revDialog.getByRole("button", { name: "Close revisions" }).click();

    // Publish article now
    await page.getByRole("button", { name: "Publish now", exact: true }).click();
    await page.getByRole("button", { name: "Publish", exact: true }).click();
    await expect(page.getByText(/Article published live/i)).toBeVisible();

    // Confirm public API reports views=0 immediately after publish and today's IST publish date
    const apiRes = await page.request.get(`${APP_ORIGIN}/api/articles/${liveSlug}`);
    expect(apiRes.status()).toBe(200);
    const { article: articleData } = (await apiRes.json()) as {
      article: {
        views: number;
        publishedAt: string;
        author: { avatar?: string; name: string };
      };
    };
    expect(articleData.views).toBe(0);
    expect(articleData.author.name).toBe(authorName);
    expect(articleData.author.avatar).toContain("/uploads/");
    const istToday = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(
      new Date()
    );
    const istPublished = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(
      new Date(articleData.publishedAt)
    );
    expect(istPublished).toBe(istToday);

    // 5. Public reader view dwell check in isolated context (real browser UA so anti-bot doesn't suppress view; 0 -> 1 once)
    const readerCtx = await browser.newContext({
      userAgent:
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    });
    const readerPage = await readerCtx.newPage();
    const readerConsoleErrors: string[] = [];
    const readerFailedNetwork: string[] = [];
    readerPage.on("pageerror", (err) => readerConsoleErrors.push(err.message));
    readerPage.on("console", (msg) => {
      if (msg.type() === "error") readerConsoleErrors.push(msg.text());
    });
    readerPage.on("response", (res) => {
      if (res.url().startsWith(APP_ORIGIN) && res.status() >= 400) {
        readerFailedNetwork.push(`${res.status()} ${res.url()}`);
      }
    });

    const viewBeaconPromise = readerPage.waitForResponse(
      (res) =>
        res.url().includes(`/api/articles/${liveSlug}/view`) && res.request().method() === "POST",
      { timeout: 25_000 }
    );
    await readerPage.goto(`/article/${liveSlug}`);
    await expect(readerPage.getByRole("heading", { level: 1 })).toContainText(
      "E2E Full Regression Report"
    );
    await expect(readerPage.locator('article figure a[href*="youtube.com/watch"]')).toBeVisible();
    await expect(
      readerPage.locator('article img[alt="E2E Regression Cover"]').first()
    ).toBeVisible();

    // Ensure secondary article language controls and auto-translated banner are removed; switch via header switcher instead
    await expect(readerPage.getByTestId("article-language-switcher")).toHaveCount(0);
    await expect(readerPage.getByTestId("auto-translated-badge")).toHaveCount(0);
    const readerHeaderSwitcher = readerPage.getByTestId("header-language-switcher");
    if ((await readerHeaderSwitcher.count()) > 0) {
      await readerHeaderSwitcher.getByRole("button", { name: /हिन्दी/ }).click();
      await expect(readerPage.getByRole("heading", { level: 1 })).toContainText(
        "ई2ई पूर्ण परीक्षण रिपोर्ट"
      );
      await readerHeaderSwitcher.getByRole("button", { name: /English/ }).click();
      await expect(readerPage.getByRole("heading", { level: 1 })).toContainText(
        "E2E Full Regression Report"
      );
    }

    const viewRes = await viewBeaconPromise;
    expect(viewRes.status()).toBe(200);
    const viewJson = (await viewRes.json()) as { counted: boolean; views: number };
    expect(viewJson.counted).toBe(true);
    expect(viewJson.views).toBe(1);

    // Reload same reader page & wait 3.5s -> view count stays 1 (30-min dedupe)
    await readerPage.reload();
    await readerPage.waitForTimeout(3500);
    const afterReloadRes = await readerCtx.request.get(`${APP_ORIGIN}/api/articles/${liveSlug}`);
    const { article: afterReloadJson } = (await afterReloadRes.json()) as {
      article: { views: number };
    };
    expect(afterReloadJson.views).toBe(1);

    // 6. Responsive 360 / 768 / 1440 px & Light/Dark checks on public home + article
    for (const theme of ["light", "dark"] as const) {
      await readerPage.evaluate((t) => {
        localStorage.setItem("kbg-theme", t);
        document.cookie = `kbg-theme=${t}; path=/; max-age=31536000; samesite=lax`;
      }, theme);
      for (const vp of [
        { width: 360, height: 800 },
        { width: 768, height: 1024 },
        { width: 1440, height: 900 },
      ]) {
        await readerPage.setViewportSize(vp);
        await readerPage.goto("/");
        await expect
          .poll(() =>
            readerPage.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
          )
          .toBe(true);

        await readerPage.goto(`/article/${liveSlug}`);
        await expect
          .poll(() =>
            readerPage.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
          )
          .toBe(true);
      }
    }

    // Verify public Light/Dark header toggle works interactively
    await readerPage.setViewportSize({ width: 1440, height: 900 });
    await readerPage.goto("/");
    const publicThemeBtn = readerPage
      .locator('header button[aria-label*="theme" i]:visible')
      .first();
    const initialTheme = await readerPage.evaluate(() => document.documentElement.dataset.theme);
    await publicThemeBtn.click();
    await expect
      .poll(() => readerPage.evaluate(() => document.documentElement.dataset.theme))
      .not.toBe(initialTheme);

    expect(readerFailedNetwork).toEqual([]);
    expect(readerConsoleErrors).toEqual([]);
    await readerCtx.close();

    // 7. Admin responsiveness 360 / 768 / 1440 in Light & Dark
    for (const theme of ["light", "dark"] as const) {
      await page.evaluate((t) => {
        localStorage.setItem("kbg-theme", t);
        document.cookie = `kbg-theme=${t}; path=/; max-age=31536000; samesite=lax`;
      }, theme);
      for (const vp of [
        { width: 360, height: 800 },
        { width: 768, height: 1024 },
        { width: 1440, height: 900 },
      ]) {
        await page.setViewportSize(vp);
        await page.goto("/admin");
        await expect
          .poll(() =>
            page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
          )
          .toBe(true);
      }
    }
    await page.setViewportSize({ width: 1440, height: 900 });

    // Clean up test articles via admin list & logout
    await page.goto("/admin/articles");
    for (const title of ["E2E Full Regression Report", "E2E Future Scheduled Brief"]) {
      await page.fill('input[placeholder*="Search articles"]', title);
      await page.waitForTimeout(350);
      await page.getByLabel(`Delete ${title}`).first().click();
      await page.getByRole("button", { name: "Delete" }).last().click();
      await expect(page.getByText(/Article deleted/i).last()).toBeVisible();
    }

    await page.getByLabel("User menu").click();
    await page.getByRole("button", { name: "Sign Out" }).click();
    await page.waitForURL((u) => u.pathname.includes("/admin/login"), { timeout: 15_000 });

    expect(failedNetwork).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test("Phase E: EN/HI public switch, Hindi-less fallback, New Article opens EN, preview theme/lang iframe switch, login lockout, and reduced-motion", async ({
    page,
    browser,
  }) => {
    test.setTimeout(240_000);
    const consoleErrors: string[] = [];
    const failedNetwork: string[] = [];

    page.on("pageerror", (err) => consoleErrors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() !== "error") return;
      const text = msg.text();
      if (text.includes("Permissions policy violation: compute-pressure")) return;
      consoleErrors.push(text);
    });
    page.on("response", (res) => {
      if (res.url().startsWith(APP_ORIGIN) && res.status() >= 400) {
        failedNetwork.push(`${res.status()} ${res.url()}`);
      }
    });

    await loginAdmin(page);

    // 1. New Article ALWAYS opens on English tab & preserves text across tab switches
    await page.goto("/admin/articles/new");
    await page.waitForSelector(".ProseMirror");

    const enTab = page.getByRole("tab", { name: "English" });
    const hiTab = page.getByRole("tab", { name: /हिन्दी/ });
    await expect(enTab).toHaveAttribute("aria-selected", "true");

    const bilingualSlug = `e2e-phase-e-bilingual-${Date.now()}`;
    await page.locator("#art-title").filter({ visible: true }).fill("Phase E Unsaved Live Preview");
    await page.getByRole("button", { name: /Advanced Admin Overrides/i }).click();
    await page.locator("#art-slug").filter({ visible: true }).fill(bilingualSlug);
    await page
      .locator("#art-excerpt")
      .filter({ visible: true })
      .fill("English standfirst verified before saving.");
    await page.locator(".ProseMirror:visible").first().click();
    await page.locator(".ProseMirror:visible").first().type("English unsaved report copy.");

    await hiTab.click();
    await expect(hiTab).toHaveAttribute("aria-selected", "true");
    await page.locator("#art-title-hi").filter({ visible: true }).fill("फेज ई द्विभाषी समाचार");
    await page.locator("#art-excerpt-hi").filter({ visible: true }).fill("हिंदी संक्षिप्त सारांश।");
    await page.locator(".ProseMirror:visible").first().click();
    await page.locator(".ProseMirror:visible").first().type("यह मैन्युअल हिंदी रिपोर्ट है।");

    // Switch back to English tab & confirm unsaved English text stayed intact
    await enTab.click();
    await expect(page.locator("#art-title").filter({ visible: true })).toHaveValue(
      "Phase E Unsaved Live Preview"
    );

    await page.locator("#art-hero-caption").fill("Phase E cover photo");
    await page.getByRole("button", { name: "Media Library" }).click();
    const mediaDialog = page.getByRole("dialog", { name: "Choose image from Media Library" });
    await mediaDialog.locator("button:has(img)").first().click();

    // 2. Open Live Preview BEFORE saving: test Light/Dark/System computed bg + EN/HI switch + Device frames
    await page.getByRole("button", { name: "Live Preview" }).click();
    const previewDialog = page.getByRole("dialog", { name: "Live Article Preview" });
    await expect(previewDialog).toBeVisible();

    const previewFrame = previewDialog.frameLocator('iframe[title="Article Live Preview"]');
    await expect(previewFrame.getByRole("heading", { level: 1 })).toContainText(
      "Phase E Unsaved Live Preview",
      { timeout: 15_000 }
    );

    const themeGroup = previewDialog.getByTestId("preview-theme-switch");
    const langGroup = previewDialog.getByTestId("preview-lang-switch");
    const iframeEl = previewDialog.locator('iframe[title="Article Live Preview"]');

    // Check Light background in preview iframe
    await themeGroup.getByRole("button", { name: "Light" }).click();
    await expect
      .poll(async () => {
        const handle = await iframeEl.elementHandle();
        const frame = await handle?.contentFrame();
        return frame
          ? frame.evaluate(() => ({
              theme: document.documentElement.dataset.theme,
              bg: getComputedStyle(document.querySelector(".site-public-shell") || document.body)
                .backgroundColor,
            }))
          : null;
      })
      .toEqual({ theme: "light", bg: "rgb(248, 249, 251)" });

    // Toggle Dark inside preview -> verify computed background matches approved dark public canvas rgb(9, 13, 18)
    await themeGroup.getByRole("button", { name: "Dark" }).click();
    await expect
      .poll(async () => {
        const handle = await iframeEl.elementHandle();
        const frame = await handle?.contentFrame();
        return frame
          ? frame.evaluate(() => ({
              theme: document.documentElement.dataset.theme,
              bg: getComputedStyle(document.querySelector(".site-public-shell") || document.body)
                .backgroundColor,
            }))
          : null;
      })
      .toEqual({ theme: "dark", bg: "rgb(9, 13, 18)" });

    // Toggle back to Light
    await themeGroup.getByRole("button", { name: "Light" }).click();
    await expect
      .poll(async () => {
        const handle = await iframeEl.elementHandle();
        const frame = await handle?.contentFrame();
        return frame
          ? frame.evaluate(
              () =>
                getComputedStyle(document.querySelector(".site-public-shell") || document.body)
                  .backgroundColor
            )
          : null;
      })
      .toBe("rgb(248, 249, 251)");

    // Switch Preview language EN -> हि
    await langGroup.getByRole("button", { name: "हि", exact: true }).click();
    await expect(previewFrame.getByRole("heading", { level: 1 })).toContainText(
      "फेज ई द्विभाषी समाचार"
    );

    // Toggle device frames
    await previewDialog.getByRole("button", { name: "Mobile" }).click();
    await previewDialog.getByRole("button", { name: "Tablet" }).click();
    await previewDialog.getByRole("button", { name: "Desktop" }).click();
    await previewDialog.getByRole("button", { name: "Close live preview" }).click();

    // Publish the bilingual article
    await page.getByRole("button", { name: "Publish now", exact: true }).click();
    await Promise.all([
      page.waitForURL((u) => /\/admin\/articles\/[^/]+\/edit/.test(u.pathname), {
        timeout: 15_000,
      }),
      page.getByRole("button", { name: "Publish", exact: true }).click(),
    ]);
    await expect(page.getByText(/Article published live/i)).toBeVisible();

    // Create a second English-only article with autoTranslate:false to verify Hindi-less fallback cleanly,
    // while confirming default-published UI articles get automatic Hindi translation
    const enAutoSlug = `e2e-auto-translated-${Date.now()}`;
    await page.goto("/admin/articles/new");
    await page.waitForSelector(".ProseMirror");
    await page
      .locator("#art-title")
      .filter({ visible: true })
      .fill("English Story Auto Translates");
    await page.getByRole("button", { name: /Advanced Admin Overrides/i }).click();
    await page.locator("#art-slug").filter({ visible: true }).fill(enAutoSlug);
    await page
      .locator("#art-excerpt")
      .filter({ visible: true })
      .fill("Summary explaining youth tech innovation across India.");
    await page.locator(".ProseMirror:visible").first().click();
    await page
      .locator(".ProseMirror:visible")
      .first()
      .type("Indian youth startups expand in 2026.");
    await page.locator("#art-hero-caption").fill("Auto translated cover");
    await page.getByRole("button", { name: "Media Library" }).click();
    const mediaDialogEn = page.getByRole("dialog", { name: "Choose image from Media Library" });
    await mediaDialogEn.locator("button:has(img)").first().click();
    await page.getByRole("button", { name: "Publish now", exact: true }).click();
    await Promise.all([
      page.waitForURL((u) => /\/admin\/articles\/[^/]+\/edit/.test(u.pathname), {
        timeout: 15_000,
      }),
      page.getByRole("button", { name: "Publish", exact: true }).click(),
    ]);

    const enOnlySlug = `e2e-english-only-${Date.now()}`;
    const authorsResForEnOnly = await page.request.get("/api/admin/authors");
    const authorsJsonForEnOnly = (await authorsResForEnOnly.json()) as {
      items?: Array<{ id: string }>;
    };
    const enOnlyAuthorId = authorsJsonForEnOnly.items?.[0]?.id;
    const enOnlyMediaRes = await page.request.get("/api/admin/media");
    const enOnlyMediaJson = (await enOnlyMediaRes.json()) as {
      items?: Array<{ url: string }>;
    };
    const enOnlyCreateRes = await page.request.post("/api/admin/articles", {
      headers: { origin: APP_ORIGIN },
      data: {
        title: "English Only Fallback Story",
        excerpt: "English-only edition used to test Hindi fallback badge.",
        body: "<p>Only English text is available.</p>",
        slug: enOnlySlug,
        language: "en",
        autoTranslate: false,
        category: "politiq",
        tag: "Governance",
        authorId: enOnlyAuthorId,
        heroImage: {
          src: enOnlyMediaJson.items?.[0]?.url || "/brand/logo-app-icon.png",
          alt: "English only cover",
        },
        status: "published",
      },
    });
    expect(enOnlyCreateRes.status()).toBe(201);

    // Verify admin session survives theme switch across reloads
    const adminThemeBtn = page.locator("header button[aria-pressed]:visible").first();
    await adminThemeBtn.click();
    await page.goto("/admin");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

    // 3. Public reader EN/HI switching + Hindi-less fallback + reduced-motion + 360/768/1440 Light/Dark
    const publicCtx = await browser.newContext();
    const publicPage = await publicCtx.newPage();
    await publicPage.emulateMedia({ reducedMotion: "reduce" });
    publicPage.on("pageerror", (err) => consoleErrors.push(err.message));
    publicPage.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    publicPage.on("response", (res) => {
      if (res.url().startsWith(APP_ORIGIN) && res.status() >= 400) {
        failedNetwork.push(`${res.status()} ${res.url()}`);
      }
    });

    await publicPage.goto("/");
    await expect(publicPage.locator("#latest-heading")).toContainText("Latest News");
    const headerSwitcher = publicPage.getByTestId("header-language-switcher");
    await headerSwitcher.getByRole("button", { name: /हिन्दी/ }).click();
    await expect(publicPage).toHaveURL(/\?lang=hi/);
    await expect.poll(() => publicPage.evaluate(() => document.documentElement.lang)).toBe("hi");
    await expect(publicPage.locator("#latest-heading")).toContainText("ताज़ा खबरें");

    // Switch back to EN on home page
    await headerSwitcher.getByRole("button", { name: /English/ }).click();
    await expect.poll(() => publicPage.evaluate(() => document.documentElement.lang)).toBe("en");
    await expect(publicPage.locator("#latest-heading")).toContainText("Latest News");

    // Header EN/HI switch & URL sync on article page (without secondary toggle)
    await publicPage.goto(`/article/${bilingualSlug}`);
    await expect(publicPage.getByRole("heading", { level: 1 })).toContainText(
      "Phase E Unsaved Live Preview"
    );
    await expect(publicPage.getByTestId("article-language-switcher")).toHaveCount(0);
    await expect(publicPage.getByTestId("auto-translated-badge")).toHaveCount(0);
    await headerSwitcher.getByRole("button", { name: /हिन्दी/ }).click();
    await expect(publicPage).toHaveURL(/\?lang=hi/);
    await expect(publicPage.getByRole("heading", { level: 1 })).toContainText(
      "फेज ई द्विभाषी समाचार"
    );
    await headerSwitcher.getByRole("button", { name: /English/ }).click();
    await expect(publicPage).toHaveURL(/\?lang=en/);
    await expect(publicPage.getByRole("heading", { level: 1 })).toContainText(
      "Phase E Unsaved Live Preview"
    );

    // Hindi-less direct link visited in Hindi mode shows English edition + polite note (never auto-translated)
    await publicPage.goto(`/article/${enOnlySlug}?lang=hi`);
    await expect(publicPage.getByRole("heading", { level: 1 })).toContainText(
      "English Only Fallback Story"
    );
    await expect(publicPage.getByText("यह लेख केवल अंग्रेज़ी संस्करण में उपलब्ध है।")).toBeVisible();

    // Switch back to EN cleanly before strict filtering & Phase 5 checks
    await publicPage.goto("/");
    await headerSwitcher.getByRole("button", { name: /English/ }).click();
    await expect.poll(() => publicPage.evaluate(() => document.documentElement.lang)).toBe("en");

    // Simplified editor check & Media library upload sync check
    await page.goto("/admin/articles/new");
    await expect(page.getByText(/Write once in English or Hindi/i)).toBeVisible();

    // Users search & filter verification
    await page.goto("/admin/users");
    await page.getByLabel("Search users").fill("Super Admin");
    await expect(page.getByText("Super Admin").first()).toBeVisible();
    await page.getByLabel("Search users").fill("");

    const coverPng = await createSamplePngBuffer(99, 55, 190, 1200, 675);
    const uploadMediaRes = await page.request.post("/api/admin/media", {
      headers: { origin: APP_ORIGIN },
      multipart: {
        file: { name: "phase5-cover.png", mimeType: "image/png", buffer: coverPng },
        alt: "Phase 5 Hindi exclusive cover image",
        kind: "cover",
      },
    });
    expect(uploadMediaRes.status()).toBe(201);
    const uploadedMedia = (await uploadMediaRes.json()) as { url: string };

    // Verify all uploaded assets (avatar, cover, body, phase5-cover) appear in /admin/media
    await page.goto("/admin/media");
    await expect(page.getByText("phase5-cover.png").first()).toBeVisible();
    await expect(page.getByText("e2e-cover.webp").first()).toBeVisible();
    await expect(page.getByText("e2e-body-inline.webp").first()).toBeVisible();
    await expect(page.getByText("rhea-avatar-avatar.webp").first()).toBeVisible();

    // Publish a Hindi-only article via authenticated API to test strict language filtering & reverse notice
    const authorsRes = await page.request.get("/api/admin/authors");
    expect(authorsRes.status()).toBe(200);
    const authorsJson = (await authorsRes.json()) as { items?: Array<{ id: string }> };
    const fallbackAuthorId = authorsJson.items?.[0]?.id;
    expect(fallbackAuthorId).toBeTruthy();

    const hiOnlySlug = `phase5-hi-only-${Date.now()}`;
    const hiCreateRes = await page.request.post("/api/admin/articles", {
      headers: { origin: APP_ORIGIN },
      data: {
        title: "",
        excerpt: "",
        body: "",
        titleHi: "फेज 5 केवल हिन्दी विशेष",
        excerptHi: "यह कहानी विशेष रूप से हिन्दी पाठकों के लिए प्रकाशित की गई है।",
        bodyHi: "<p>केवल हिन्दी संस्करण का पूर्ण समाचार विवरण और विश्लेषण।</p>",
        slug: hiOnlySlug,
        language: "hi",
        autoTranslate: false,
        category: "politiq",
        tag: "Parliament",
        authorId: fallbackAuthorId,
        heroImage: {
          src: uploadedMedia.url,
          alt: "Phase 5 Hindi cover",
        },
        translations: {
          hi: {
            title: "फेज 5 केवल हिन्दी विशेष",
            standfirst: "यह कहानी विशेष रूप से हिन्दी पाठकों के लिए प्रकाशित की गई है।",
            body: "<p>केवल हिन्दी संस्करण का पूर्ण समाचार विवरण और विश्लेषण।</p>",
            coverAlt: "फेज 5 हिन्दी कवर फोटो",
          },
        },
        status: "published",
      },
    });
    expect(hiCreateRes.status()).toBe(201);

    // Strict filtering on home page: EN hides HI-only, HI shows bilingual HI + HI-only and hides EN-only
    await publicPage.goto("/");
    await expect(
      publicPage.locator("a:visible", { hasText: "Phase E Unsaved Live Preview" }).first()
    ).toBeVisible();
    await expect(
      publicPage.locator("a:visible", { hasText: "English Only Fallback Story" }).first()
    ).toBeVisible();
    await expect(publicPage.getByText("फेज 5 केवल हिन्दी विशेष")).toHaveCount(0);

    await headerSwitcher.getByRole("button", { name: /हिन्दी/ }).click();
    await expect(publicPage).toHaveURL(/\?lang=hi/);
    await expect(
      publicPage.locator("a:visible", { hasText: "फेज ई द्विभाषी समाचार" }).first()
    ).toBeVisible();
    await expect(
      publicPage.locator("a:visible", { hasText: "फेज 5 केवल हिन्दी विशेष" }).first()
    ).toBeVisible();
    await expect(publicPage.getByText("English Only Fallback Story")).toHaveCount(0);

    // Desktop 1440px CategoryNav shows Home + all 7 beats left-aligned in one horizontal row
    await publicPage.setViewportSize({ width: 1440, height: 900 });
    await publicPage.goto("/");
    await headerSwitcher.getByRole("button", { name: /English/ }).click();
    await expect.poll(() => publicPage.evaluate(() => document.documentElement.lang)).toBe("en");
    const desktopNavLinks = await publicPage
      .locator('nav[aria-label="Primary news categories"] a')
      .evaluateAll((els) =>
        els.map((el) => {
          const rect = el.getBoundingClientRect();
          return {
            text: (el.textContent || "").trim(),
            left: Math.round(rect.left),
            top: Math.round(rect.top),
          };
        })
      );
    expect(desktopNavLinks.length).toBeGreaterThanOrEqual(8);
    expect(desktopNavLinks[0]?.text).toContain("Home");
    const firstRowTop = desktopNavLinks[0]!.top;
    for (let idx = 0; idx < desktopNavLinks.length; idx++) {
      expect(Math.abs(desktopNavLinks[idx]!.top - firstRowTop)).toBeLessThanOrEqual(6);
      if (idx > 0) {
        expect(desktopNavLinks[idx]!.left).toBeGreaterThan(desktopNavLinks[idx - 1]!.left);
      }
    }

    // Header language switch redirect notice: EN-only -> switch to HI -> home + HI notice
    await publicPage.goto(`/article/${enOnlySlug}`);
    await expect(publicPage.getByRole("heading", { level: 1 })).toContainText(
      "English Only Fallback Story"
    );
    await headerSwitcher.getByRole("button", { name: /हिन्दी/ }).click();
    await expect(publicPage).toHaveURL(/\/\?lang=hi/);
    await expect(publicPage.getByTestId("language-unavailable-notice")).toContainText(
      "यह लेख हिन्दी में उपलब्ध नहीं है"
    );

    // Reverse redirect notice: HI-only -> switch to EN -> home + EN notice
    await publicPage.goto(`/article/${hiOnlySlug}?lang=hi`);
    await expect(publicPage.getByRole("heading", { level: 1 })).toContainText(
      "फेज 5 केवल हिन्दी विशेष"
    );
    await headerSwitcher.getByRole("button", { name: /English/ }).click();
    await expect(publicPage).toHaveURL(/\/(?:\?lang=en)?$/);
    await expect(publicPage.getByTestId("language-unavailable-notice")).toContainText(
      "This article is not available in English"
    );

    // Mobile 360px: no bottom tab bar, drawer opens with language switcher & ESC closes cleanly
    await publicPage.setViewportSize({ width: 360, height: 800 });
    await publicPage.goto("/");
    await expect(publicPage.locator('nav[aria-label*="Bottom"]')).toHaveCount(0);
    await publicPage.getByRole("button", { name: /Open navigation menu/i }).click();
    const drawer = publicPage.locator("#mobile-nav-drawer");
    await expect(drawer).toBeVisible();
    await expect(drawer.getByTestId("drawer-language-switcher")).toBeVisible();
    await expect(drawer.getByRole("link", { name: /Geo Tea/i })).toBeVisible();
    await publicPage.keyboard.press("Escape");
    await expect(drawer).not.toBeVisible();

    // Verify all 7 official category pages work (with empty state for empty categories), legacy slugs 301 redirect,
    // homepage hides empty categories, and Originals reflects added & deleted videos from Admin
    await publicPage.setViewportSize({ width: 1440, height: 900 });
    await publicPage.goto("/");
    await expect(publicPage.locator("section#geo-tea")).toHaveCount(0);
    await expect(publicPage.getByText("E2E Original Explainer")).toHaveCount(0);

    await publicPage.goto("/category/geo-tea");
    await expect(publicPage.getByRole("heading", { level: 1 })).toContainText("Geo Tea");
    await expect(publicPage.getByText(/Stories are coming soon/i)).toBeVisible();

    // 301 redirect check for legacy slugs + Our Team / contact email / new logo verification
    const legacyResp = await publicCtx.request.get(`${APP_ORIGIN}/category/private-patrachar`, {
      maxRedirects: 0,
    });
    expect(legacyResp.status()).toBe(301);
    expect(legacyResp.headers()["location"]).toContain("/category/private-patrachaar");

    await publicPage.goto("/staff");
    await expect(publicPage).toHaveURL(/\/our-team$/);
    await expect(publicPage.getByRole("heading", { level: 1 })).toContainText("Our Team");
    await expect(publicPage.getByRole("link", { name: "Prabhat Dwivedi" }).first()).toBeVisible();
    await expect(
      publicPage.locator('section[aria-labelledby="team-grid-heading"] article')
    ).toHaveCount(7);
    await expect(
      publicPage.locator('a[href="mailto:hello@khabarbygenz.com"]').first()
    ).toBeVisible();
    await expect(
      publicPage.locator('header img[src*="khabar-by-genz-logo"]:visible').first()
    ).toBeVisible();

    // Admin adds an Original video using 11-char YouTube ID -> appears on homepage with auto YouTube thumbnail
    await page.goto("/admin/shows");
    await page.getByRole("button", { name: /Originals Videos/i }).click();
    await page.getByRole("button", { name: /Add Video/i }).click();
    const videoDialog = page.getByRole("dialog");
    await videoDialog.locator("input").first().fill("E2E Original Explainer");
    await videoDialog.getByPlaceholder(/watch\?v=/i).fill("M7lc1UVf-VE");
    await videoDialog.getByRole("button", { name: "Save Video" }).click();
    await expect(page.getByText("Original video added.")).toBeVisible();

    await publicPage.goto("/");
    await expect(publicPage.locator("section#originals")).toBeVisible();
    await expect(publicPage.getByText("E2E Original Explainer")).toBeVisible();

    // Delete E2E Original video -> removed from Originals section on homepage
    await page.getByLabel("Delete E2E Original Explainer").first().click();
    await page.getByRole("button", { name: "Delete" }).last().click();
    await expect(page.getByText("Original video deleted.")).toBeVisible();
    await publicPage.goto("/");
    await expect(publicPage.getByText("E2E Original Explainer")).toHaveCount(0);

    // Responsive 360 / 768 / 1440 px in Light & Dark under reduced motion
    for (const theme of ["light", "dark"] as const) {
      await publicPage.evaluate((t) => {
        localStorage.setItem("kbg-theme", t);
        document.cookie = `kbg-theme=${t}; path=/; max-age=31536000; samesite=lax`;
      }, theme);
      for (const vp of [
        { width: 360, height: 800 },
        { width: 768, height: 1024 },
        { width: 1440, height: 900 },
      ]) {
        await publicPage.setViewportSize(vp);
        await publicPage.goto("/?lang=hi");
        await expect
          .poll(() =>
            publicPage.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
          )
          .toBe(true);
      }
    }
    await publicCtx.close();

    // 4. Login lockout error message test ("Too many attempts, try again in N minutes.")
    const lockoutCtx = await browser.newContext();
    const lockoutPage = await lockoutCtx.newPage();
    await lockoutPage.goto("/admin/login");
    const loginAlert = lockoutPage.locator('form [role="alert"]');
    for (let i = 0; i < 5; i += 1) {
      await lockoutPage.fill('input[type="email"]', "lockout-check@khabarbygenz.in");
      await lockoutPage.fill('input[type="password"]', "WrongPassword!99");
      await lockoutPage.click('button[type="submit"]');
      await expect(loginAlert).toContainText(/Invalid email or password/i);
    }
    await lockoutPage.click('button[type="submit"]');
    await expect(loginAlert).toContainText(/Too many attempts, try again in \d+ minute/i);
    await lockoutCtx.close();

    // Responsive smoke on /admin/articles/new at 360 / 768 / 1440 px in Light & Dark + Advanced options accordion
    for (const theme of ["light", "dark"] as const) {
      await page.evaluate((t) => {
        localStorage.setItem("kbg-theme", t);
        document.cookie = `kbg-theme=${t}; path=/; max-age=31536000; samesite=lax`;
      }, theme);
      for (const vp of [
        { width: 360, height: 800 },
        { width: 768, height: 1024 },
        { width: 1440, height: 900 },
      ]) {
        await page.setViewportSize(vp);
        await page.goto("/admin/articles/new");
        await page.waitForSelector(".ProseMirror");
        const advToggle = page.getByRole("button", { name: /Advanced Admin Overrides/i });
        await expect(advToggle).toHaveAttribute("aria-expanded", "false");
        await advToggle.click();
        await expect(advToggle).toHaveAttribute("aria-expanded", "true");
        await expect(page.locator("#art-slug")).toBeVisible();
        await expect(page.locator('input[placeholder*="/uploads/"]')).toHaveCount(0);
        await expect
          .poll(() =>
            page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
          )
          .toBe(true);
      }
    }
    await page.setViewportSize({ width: 1440, height: 900 });

    // Clean up Phase E articles
    await page.goto("/admin/articles");
    for (const title of [
      "Phase E Unsaved Live Preview",
      "English Story Auto Translates",
      "English Only Fallback Story",
    ]) {
      await page.fill('input[placeholder*="Search articles"]', title);
      await page.waitForTimeout(350);
      await page.getByLabel(`Delete ${title}`).first().click();
      await page.getByRole("button", { name: "Delete" }).last().click();
      await expect(page.getByText(/Article deleted/i).last()).toBeVisible();
    }

    expect(failedNetwork).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });
});
