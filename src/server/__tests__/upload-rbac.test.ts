import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as uploadMediaRoute } from "@/app/api/admin/media/route";
import { assertSameOrigin, validateImageUpload } from "@/server/auth/security";
import { SESSION_COOKIE_NAME, signSessionToken } from "@/server/auth/session";
import { clearTestMongoCollections, startTestMongo, stopTestMongo } from "@/server/db/testHarness";
import { MediaModel, UserModel } from "@/server/models";
import { uploadMediaAsset } from "@/server/repositories/adminOperations.service";
import { resolveUploadRoot } from "@/server/services/storage";

async function makeTinyPng(r = 30, g = 80, b = 180): Promise<Buffer> {
  return sharp({ create: { width: 120, height: 80, channels: 3, background: { r, g, b } } })
    .png()
    .toBuffer();
}

describe("Upload pipeline RBAC, MIME normalization, and same-origin safety", () => {
  let tmpUploadDir: string;

  beforeAll(async () => {
    await startTestMongo();
    tmpUploadDir = fs.mkdtempSync(path.join(os.tmpdir(), "kbg-upload-rbac-"));
  }, 60_000);

  afterAll(async () => {
    await stopTestMongo();
    fs.rmSync(tmpUploadDir, { recursive: true, force: true });
  });

  beforeEach(async () => {
    await clearTestMongoCollections();
    process.env.STORAGE_PROVIDER = "local";
    process.env.UPLOAD_DIR = tmpUploadDir;
    delete process.env.VERCEL;
  });

  it("permits active super_admin, editor, and author accounts to upload media", async () => {
    const roles = ["super_admin", "editor", "author"] as const;

    for (const [idx, role] of roles.entries()) {
      const userDoc = await UserModel.create({
        name: `Test ${role}`,
        slug: `test-${role}-${idx}`,
        email: `${role}@khabarbygenz.test`,
        passwordHash: "hash",
        role,
        status: "active",
      });

      const token = await signSessionToken({
        sub: userDoc._id.toString(),
        email: userDoc.email,
        role,
        name: userDoc.name,
      });

      const png = await makeTinyPng(20 + idx * 30, 90, 180);
      const formData = new FormData();
      formData.append(
        "file",
        new File([new Uint8Array(png)], `story-${role}.png`, { type: "image/png" })
      );
      formData.append("kind", "cover");

      const req = new Request("https://khabarbygenz.in/api/admin/media", {
        method: "POST",
        headers: {
          cookie: `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
          host: "khabarbygenz.in",
          origin: "https://khabarbygenz.in",
        },
        body: formData,
      });

      const res = await uploadMediaRoute(req);
      expect(res.status).toBe(201);
      const body = (await res.json()) as { url?: string; id?: string };
      expect(body.url).toMatch(/^\/uploads\//);
      expect(body.id).toBeTruthy();

      const saved = await MediaModel.findById(body.id).lean();
      expect(saved).toBeTruthy();
      expect(saved?.uploadedBy?.toString()).toBe(userDoc._id.toString());
    }
  });

  it("rejects unauthenticated and inactive/pending users with 401", async () => {
    const png = await makeTinyPng();

    const makeReq = (cookieHeader?: string) => {
      const formData = new FormData();
      formData.append("file", new File([new Uint8Array(png)], "unauth.png", { type: "image/png" }));
      return new Request("https://khabarbygenz.in/api/admin/media", {
        method: "POST",
        headers: {
          ...(cookieHeader ? { cookie: cookieHeader } : {}),
          host: "khabarbygenz.in",
          origin: "https://khabarbygenz.in",
        },
        body: formData,
      });
    };

    const unauthRes = await uploadMediaRoute(makeReq());
    expect(unauthRes.status).toBe(401);

    for (const badStatus of ["inactive", "pending"] as const) {
      const userDoc = await UserModel.create({
        name: `User ${badStatus}`,
        slug: `user-${badStatus}`,
        email: `${badStatus}@khabarbygenz.test`,
        passwordHash: "hash",
        role: "author",
        status: badStatus,
      });
      const token = await signSessionToken({
        sub: userDoc._id.toString(),
        email: userDoc.email,
        role: "author",
        name: userDoc.name,
      });
      const res = await uploadMediaRoute(
        makeReq(`${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`)
      );
      expect(res.status).toBe(401);
    }
  });

  it("normalizes browser MIME quirks (image/jpg, application/octet-stream) while verifying magic bytes", async () => {
    const png = await makeTinyPng(10, 40, 200);
    expect(validateImageUpload(png, "image/x-png").valid).toBe(true);
    expect(validateImageUpload(png, "application/octet-stream").valid).toBe(true);

    const jpg = await sharp({
      create: { width: 80, height: 80, channels: 3, background: { r: 200, g: 50, b: 50 } },
    })
      .jpeg()
      .toBuffer();
    expect(validateImageUpload(jpg, "image/jpg").valid).toBe(true);
    expect(validateImageUpload(jpg, "image/pjpeg").valid).toBe(true);

    // Spoofed text payload disguised as image/jpeg must still fail signature inspection
    const spoofed = Buffer.from("<html><script>alert(1)</script></html>");
    const spoofRes = validateImageUpload(spoofed, "image/jpeg");
    expect(spoofRes.valid).toBe(false);
  });

  it("accepts comma-separated x-forwarded-host and www/apex variants in assertSameOrigin", () => {
    const multiProxyReq = new Request("https://www.khabarbygenz.in/api/admin/media", {
      method: "POST",
      headers: {
        origin: "https://khabarbygenz.in",
        "x-forwarded-host": "www.khabarbygenz.in, proxy.internal",
        "x-forwarded-proto": "https",
      },
    });
    expect(() => assertSameOrigin(multiProxyReq)).not.toThrow();

    const evilReq = new Request("https://www.khabarbygenz.in/api/admin/media", {
      method: "POST",
      headers: {
        origin: "https://evil.example.com",
        host: "www.khabarbygenz.in",
      },
    });
    expect(() => assertSameOrigin(evilReq)).toThrow("Cross-origin request rejected.");
  });

  it("does not reuse stale missing local files on hash match when disk file is gone", async () => {
    const userDoc = await UserModel.create({
      name: "Dedupe Tester",
      slug: "dedupe-tester",
      email: "dedupe@khabarbygenz.test",
      passwordHash: "hash",
      role: "author",
      status: "active",
    });
    const png = await makeTinyPng(120, 120, 120);
    const cryptoMod = await import("node:crypto");
    const hash = cryptoMod.createHash("sha256").update(png).digest("hex");

    // Seed stale Media record pointing to missing local disk path
    await MediaModel.create({
      url: "/uploads/2025/01/missing-ghost.webp",
      secure_url: "/uploads/2025/01/missing-ghost.webp",
      filename: "missing-ghost.png",
      mime: "image/webp",
      size: 100,
      width: 120,
      height: 80,
      hash,
      kind: "general",
      alt: "Missing file",
      uploadedBy: userDoc._id,
    });

    const asset = await uploadMediaAsset(
      {
        id: userDoc._id.toString(),
        name: userDoc.name,
        slug: userDoc.slug,
        email: userDoc.email,
        role: "author",
        status: "active",
        avatar: "",
        authorTitle: "Author",
        bio: "",
        joinedAt: new Date().toISOString(),
        mustChangePassword: false,
      },
      png,
      "fresh-upload.png",
      "image/png",
      "Fresh upload"
    );

    expect(asset.deduplicated).toBe(false);
    expect(asset.url).not.toBe("/uploads/2025/01/missing-ghost.webp");
    const diskRel = asset.url.replace(/^\/uploads\//, "");
    expect(fs.existsSync(path.join(resolveUploadRoot(), diskRel))).toBe(true);
    void vi;
  });
});
