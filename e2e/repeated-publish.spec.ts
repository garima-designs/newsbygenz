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

test.describe("Repeated Consecutive Publishing & Article Detail Integrity", () => {
  test("publishes 18 consecutive articles in one browser session (EN/HI, draft->publish, edit, uploads) + verifies designation & uncropped image", async ({
    page,
    browser,
  }) => {
    test.setTimeout(420_000);
    const failedResponses: Array<{
      index: number;
      method: string;
      url: string;
      status: number;
      body: string;
    }> = [];
    const consoleErrors: string[] = [];
    let currentArticleIdx = 0;

    page.on("pageerror", (err) => consoleErrors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() !== "error") return;
      const text = msg.text();
      if (text.includes("Permissions policy violation: compute-pressure")) return;
      consoleErrors.push(text);
    });
    page.on("response", async (res) => {
      if (res.url().startsWith(APP_ORIGIN) && res.status() >= 400) {
        // Ignore the deliberate bad-file upload probe on iteration 1
        if (
          res.url().includes("/api/admin/media") &&
          res.status() === 400 &&
          currentArticleIdx === 1
        ) {
          return;
        }
        let body = "";
        try {
          body = await res.text();
        } catch {
          body = "";
        }
        failedResponses.push({
          index: currentArticleIdx,
          method: res.request().method(),
          url: res.url(),
          status: res.status(),
          body: body.slice(0, 300),
        });
      }
    });

    await loginAdmin(page);

    // Ensure editable designation works on Authors page
    await page.goto("/admin/authors");
    await page.getByRole("button", { name: /Add Author/i }).click();
    const authorDialog = page.getByRole("dialog");
    await expect(authorDialog.locator("#author-designation")).toHaveValue("Correspondent");
    const specialAuthorName = `Anushka Test ${Date.now()}`;
    await authorDialog.locator('input[required]:not([type="email"])').fill(specialAuthorName);
    await authorDialog
      .locator('input[type="email"]')
      .fill(`anushka-desig-${Date.now()}@khabarbygenz.in`);
    await authorDialog.locator("#author-designation").fill("Senior Correspondent");
    await authorDialog.getByRole("button", { name: "Invite Author" }).click();
    await authorDialog.getByRole("button", { name: "Done" }).click();
    await expect(page.getByText("Senior Correspondent").first()).toBeVisible();

    let lastPortraitArticleUrl = "";
    let lastLandscapeArticleUrl = "";

    for (let i = 1; i <= 18; i++) {
      currentArticleIdx = i;
      const isHindi = i % 3 === 0;
      const isPortrait = i % 2 === 0;
      const png = await createSamplePngBuffer(
        (i * 41) % 240,
        (i * 73) % 240,
        (i * 107) % 240,
        isPortrait ? 600 : 1200,
        isPortrait ? 900 : 675
      );

      await page.goto("/admin/articles/new");
      await page.waitForSelector(".ProseMirror");

      if (i === 1) {
        await page.locator("#art-author").filter({ visible: true }).selectOption({
          label: specialAuthorName,
        });
      }

      // Use intentional identical titles on i=4 & i=5 to verify auto-slug never fails with duplicate conflict
      const baseTitle =
        i === 4 || i === 5
          ? "Repeated Identical Headline Auto Slug Check"
          : `Consecutive Publish Verification Story ${i} (${Date.now()})`;

      if (isHindi) {
        await page.getByRole("tab", { name: /हिन्दी/ }).click();
        await page
          .locator("#art-title-hi")
          .filter({ visible: true })
          .fill(`लगातार प्रकाशन जांच रिपोर्ट ${i} ${Date.now()}`);
        await page
          .locator("#art-excerpt-hi")
          .filter({ visible: true })
          .fill(`लगातार प्रकाशन सारांश ${i}।`);
        await page.locator(".ProseMirror:visible").first().click();
        await page
          .locator(".ProseMirror:visible")
          .first()
          .type(`लगातार प्रकाशन परीक्षण सामग्री संख्या ${i}।`);
      } else {
        await page.locator("#art-title").filter({ visible: true }).fill(baseTitle);
        await page
          .locator("#art-excerpt")
          .filter({ visible: true })
          .fill(`Full width editorial summary for consecutive publish ${i}.`);
        await page.locator(".ProseMirror:visible").first().click();
        await page
          .locator(".ProseMirror:visible")
          .first()
          .type(`Editorial report paragraph for consecutive publish ${i}.`);
      }

      const heroPanel = page.getByTestId("hero-image-panel");
      if (i === 1) {
        // Test failed upload followed by recovery retry
        const [badChooser] = await Promise.all([
          page.waitForEvent("filechooser"),
          heroPanel.locator('label:has-text("Upload")').first().click(),
        ]);
        await badChooser.setFiles({
          name: "bad.txt",
          mimeType: "text/plain",
          buffer: Buffer.from("invalid"),
        });
        await expect(heroPanel.locator('[role="alert"]')).toBeVisible();
      }

      const [heroChooser] = await Promise.all([
        page.waitForEvent("filechooser"),
        heroPanel.locator('label:has-text("Upload")').first().click(),
      ]);
      await heroChooser.setFiles({
        name: `seq-cover-${i}.png`,
        mimeType: "image/png",
        buffer: png,
      });
      await expect(
        page.getByText(/Cover image uploaded and saved to Media Library/i)
      ).toBeVisible();

      if (i === 2) {
        // Test Draft save -> Edit -> Publish + inline body image
        await page.getByRole("button", { name: "Draft", exact: true }).click();
        await Promise.all([
          page.waitForURL((u) => /\/admin\/articles\/[^/]+\/edit/.test(u.pathname), {
            timeout: 20_000,
          }),
          page.getByRole("button", { name: "Save Draft", exact: true }).click(),
        ]);
        await page.waitForSelector(".ProseMirror");

        const bodyPng = await createSamplePngBuffer(25, 160, 120, 700, 950);
        const [bodyChooser] = await Promise.all([
          page.waitForEvent("filechooser"),
          page.locator('label[title="Upload Image from Computer"]:visible').first().click(),
        ]);
        await bodyChooser.setFiles({
          name: "seq-inline-portrait.png",
          mimeType: "image/png",
          buffer: bodyPng,
        });
        await expect(page.locator('.ProseMirror:visible img[src^="/uploads/"]')).toBeVisible();

        await page.getByRole("button", { name: "Publish now", exact: true }).click();
        await page.getByRole("button", { name: "Publish", exact: true }).click();
        await expect(page.getByText(/Article published live/i)).toBeVisible();
      } else {
        await page.getByRole("button", { name: "Publish now", exact: true }).click();
        await Promise.all([
          page.waitForURL((u) => /\/admin\/articles\/[^/]+\/edit/.test(u.pathname), {
            timeout: 20_000,
          }),
          page.getByRole("button", { name: "Publish", exact: true }).click(),
        ]);
        await expect(page.getByText(/Article published live/i)).toBeVisible();
      }

      if (i === 1) {
        const slugVal = await page.evaluate(async () => {
          const id = window.location.pathname.split("/").slice(-2, -1)[0];
          const res = await fetch(`/api/admin/articles/${id}`);
          const d = (await res.json()) as { slug: string };
          return d.slug;
        });
        lastLandscapeArticleUrl = `/article/${slugVal}`;
      }
      if (i === 2) {
        const slugVal = await page.evaluate(async () => {
          const id = window.location.pathname.split("/").slice(-2, -1)[0];
          const res = await fetch(`/api/admin/articles/${id}`);
          const d = (await res.json()) as { slug: string };
          return d.slug;
        });
        lastPortraitArticleUrl = `/article/${slugVal}`;
      }
    }

    expect(failedResponses).toEqual([]);
    expect(consoleErrors).toEqual([]);

    // Verify rendered public article pages: Senior Correspondent, uncropped images, no secondary toggle
    const readerCtx = await browser.newContext();
    const readerPage = await readerCtx.newPage();

    await readerPage.goto(`${APP_ORIGIN}${lastLandscapeArticleUrl}`);
    await expect(readerPage.getByText("Senior Correspondent").first()).toBeVisible();
    await expect(readerPage.getByTestId("article-language-switcher")).toHaveCount(0);
    await expect(readerPage.getByTestId("auto-translated-badge")).toHaveCount(0);

    await readerPage.goto(`${APP_ORIGIN}${lastPortraitArticleUrl}`);
    const coverImg = readerPage.locator("article figure img").first();
    await expect(coverImg).toBeVisible();
    const portraitBox = await coverImg.evaluate((el) => {
      const img = el as HTMLImageElement;
      const rect = el.getBoundingClientRect();
      return {
        naturalRatio: img.naturalWidth / img.naturalHeight,
        renderedRatio: rect.width / rect.height,
        objectFit: getComputedStyle(el).objectFit,
      };
    });
    expect(portraitBox.objectFit).toBe("contain");
    expect(Math.abs(portraitBox.naturalRatio - portraitBox.renderedRatio)).toBeLessThan(0.08);
    await readerCtx.close();
  });
});
