import fs from "node:fs";
import path from "node:path";
import bcrypt from "bcryptjs";
import sharp from "sharp";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as createAuthorHandler } from "@/app/api/admin/authors/route";
import { PATCH as patchAuthorHandler } from "@/app/api/admin/authors/[id]/route";
import { POST as uploadMediaHandler } from "@/app/api/admin/media/route";
import { PATCH as patchProfileHandler } from "@/app/api/auth/profile/route";
import { getAuthorInitials, isCustomAvatarUrl } from "@/components/ui/AuthorAvatar";
import { SESSION_COOKIE_NAME, signSessionToken } from "@/server/auth/session";
import { clearTestMongoCollections, startTestMongo, stopTestMongo } from "@/server/db/testHarness";
import { MediaModel, UserModel } from "@/server/models";

const ORIGIN = "http://localhost:3000";

async function makeSquarePng(size = 420) {
  return sharp({
    create: { width: size, height: size, channels: 3, background: { r: 41, g: 75, b: 159 } },
  })
    .png()
    .toBuffer();
}

describe("Author profile photos & default English locale behavior", () => {
  const uploadedLocalFiles: string[] = [];

  beforeAll(async () => {
    await startTestMongo();
  }, 30000);

  afterAll(async () => {
    for (const filePath of uploadedLocalFiles) {
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    }
    await stopTestMongo();
  }, 15000);

  beforeEach(async () => {
    await clearTestMongoCollections();
  });

  it("allows a logged-in author to upload an avatar (creating a Media record), update & clear their own profile photo, and supports admin create/remove", async () => {
    const hash = await bcrypt.hash("Pass1234!@", 8);
    const [adminDoc, authorDoc] = await UserModel.create([
      {
        name: "Desk Admin",
        slug: "desk-admin",
        email: "admin@test.local",
        passwordHash: hash,
        role: "super_admin",
        status: "active",
        authorTitle: "Editor-in-Chief",
      },
      {
        name: "Riya Sharma",
        slug: "riya-sharma",
        email: "riya@test.local",
        passwordHash: hash,
        role: "author",
        status: "active",
        authorTitle: "Reporter",
      },
    ]);

    const authorToken = await signSessionToken({
      sub: authorDoc._id.toString(),
      email: authorDoc.email,
      name: authorDoc.name,
      role: "author",
    });
    const adminToken = await signSessionToken({
      sub: adminDoc._id.toString(),
      email: adminDoc.email,
      name: adminDoc.name,
      role: "super_admin",
    });

    // 1. Author uploads square avatar via /api/admin/media
    const pngBuffer = await makeSquarePng(420);
    const form = new FormData();
    form.append(
      "file",
      new File([new Uint8Array(pngBuffer)], "riya-avatar.png", { type: "image/png" })
    );
    form.append("alt", "Riya Sharma profile photo");
    form.append("kind", "avatar");

    const uploadRes = await uploadMediaHandler(
      new Request(`${ORIGIN}/api/admin/media`, {
        method: "POST",
        headers: {
          origin: ORIGIN,
          cookie: `${SESSION_COOKIE_NAME}=${authorToken}`,
        },
        body: form,
      })
    );
    expect(uploadRes.status).toBe(201);
    const mediaJson = (await uploadRes.json()) as { id: string; url: string };
    expect(mediaJson.url).toBeTruthy();

    if (mediaJson.url.startsWith("/uploads/")) {
      uploadedLocalFiles.push(path.join(process.cwd(), "public", mediaJson.url));
    }

    const mediaRecord = await MediaModel.findById(mediaJson.id).lean();
    expect(mediaRecord).toBeTruthy();
    expect(mediaRecord?.url).toBe(mediaJson.url);

    // 2. Author saves uploaded avatar from their own profile menu (/api/auth/profile)
    const selfRes = await patchProfileHandler(
      new Request(`${ORIGIN}/api/auth/profile`, {
        method: "PATCH",
        headers: {
          "content-type": "application/json",
          origin: ORIGIN,
          cookie: `${SESSION_COOKIE_NAME}=${authorToken}`,
        },
        body: JSON.stringify({ avatar: mediaJson.url }),
      })
    );
    expect(selfRes.status).toBe(200);
    const updatedAuthor = await UserModel.findById(authorDoc._id).lean();
    expect(updatedAuthor?.avatar).toBe(mediaJson.url);
    expect(isCustomAvatarUrl(updatedAuthor?.avatar)).toBe(true);

    // 3. Admin creates another author with photo, then removes it back to colored initials fallback
    const createRes = await createAuthorHandler(
      new Request(`${ORIGIN}/api/admin/authors`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: ORIGIN,
          cookie: `${SESSION_COOKIE_NAME}=${adminToken}`,
        },
        body: JSON.stringify({
          name: "Kabir Verma",
          email: "kabir@test.local",
          role: "author",
          status: "active",
          authorTitle: "Correspondent",
          avatar: mediaJson.url,
        }),
      })
    );
    expect(createRes.status).toBe(201);
    const createdJson = (await createRes.json()) as { user: { id: string; avatar: string } };
    expect(createdJson.user.avatar).toBe(mediaJson.url);

    const clearRes = await patchAuthorHandler(
      new Request(`${ORIGIN}/api/admin/authors/${createdJson.user.id}`, {
        method: "PATCH",
        headers: {
          "content-type": "application/json",
          origin: ORIGIN,
          cookie: `${SESSION_COOKIE_NAME}=${adminToken}`,
        },
        body: JSON.stringify({ avatar: "" }),
      }),
      { params: Promise.resolve({ id: createdJson.user.id }) }
    );
    expect(clearRes.status).toBe(200);
    const clearedDoc = await UserModel.findById(createdJson.user.id).lean();
    expect(clearedDoc?.avatar).toBe("");
    expect(isCustomAvatarUrl(clearedDoc?.avatar)).toBe(false);
    expect(getAuthorInitials("Kabir Verma")).toBe("KV");
  });

  it("defaults first-time visitors to English regardless of Accept-Language header", async () => {
    vi.resetModules();
    vi.doMock("next/headers", () => ({
      headers: async () => new Headers({ "accept-language": "hi-IN,hi;q=0.9,en;q=0.8" }),
      cookies: async () => ({ get: () => undefined }),
    }));

    const { getRequestLocale } = await import("@/i18n/server");
    const locale = await getRequestLocale("en");
    expect(locale).toBe("en");
    vi.doUnmock("next/headers");
  });
});
