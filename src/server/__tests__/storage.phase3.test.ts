import fs from "node:fs";
import path from "node:path";
import { PassThrough } from "node:stream";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import sharp from "sharp";
import { v2 as cloudinarySdk } from "cloudinary";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { connectToDatabase } from "@/server/db/connect";
import { authErrorResponse } from "@/server/auth/guards";
import { ArticleModel, CategoryModel, MediaModel, UserModel } from "@/server/models";
import { deleteMediaSafely, uploadMediaAsset } from "@/server/repositories/adminOperations.service";
import {
  CloudinaryStorageProvider,
  LocalStorageProvider,
  StorageConfigurationError,
  getStorageProvider,
  resolveUploadRoot,
} from "@/server/services/storage";
import type { UserDto } from "@/server/auth/session";

let mongod: MongoMemoryServer;
let actor: UserDto;

async function makeTestPng(width = 600, height = 400, r = 41, g = 75, b = 159) {
  return sharp({ create: { width, height, channels: 3, background: { r, g, b } } })
    .png()
    .toBuffer();
}

describe("Phase 3: Upload storage selection, serverless guard, UPLOAD_DIR & Media sync", () => {
  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    process.env.MONGODB_URI = mongod.getUri("khabar_genz_test");
    process.env.MONGODB_DB = "khabar_genz_test";
    await connectToDatabase();
  }, 30000);

  afterAll(async () => {
    vi.restoreAllMocks();
    await mongoose.disconnect();
    if (mongod) await mongod.stop();
  }, 15000);

  beforeEach(async () => {
    await Promise.all([
      UserModel.deleteMany({}),
      ArticleModel.deleteMany({}),
      MediaModel.deleteMany({}),
      CategoryModel.deleteMany({}),
    ]);

    const userDoc = await UserModel.create({
      name: "Storage Editor",
      slug: "storage-editor",
      email: "storage@khabarbygenz.in",
      passwordHash: "hash",
      role: "editor",
      status: "active",
    });

    actor = {
      id: userDoc._id.toString(),
      name: userDoc.name,
      slug: userDoc.slug,
      email: userDoc.email,
      role: "editor",
      status: "active",
      avatar: "/brand/logo-app-icon.png",
      bio: "",
      authorTitle: "Editor",
      joinedAt: new Date().toISOString(),
    };
  });

  it("defaults to Cloudinary when CLOUDINARY_* vars are set and blocks local disk writes on Vercel serverless", () => {
    const snapshot = { ...process.env };
    try {
      delete process.env.STORAGE_PROVIDER;
      delete process.env.STORAGE_DRIVER;
      delete process.env.BLOB_READ_WRITE_TOKEN;
      delete process.env.VERCEL;
      process.env.CLOUDINARY_CLOUD_NAME = "demo-cloud";
      process.env.CLOUDINARY_API_KEY = "demo-key";
      process.env.CLOUDINARY_API_SECRET = "demo-secret";

      expect(getStorageProvider()).toBeInstanceOf(CloudinaryStorageProvider);

      // Even if VERCEL=1 is set alongside local fallback, must NEVER touch disk or return raw ENOENT
      delete process.env.CLOUDINARY_CLOUD_NAME;
      delete process.env.CLOUDINARY_API_KEY;
      delete process.env.CLOUDINARY_API_SECRET;
      process.env.VERCEL = "1";

      const mkdirSpy = vi.spyOn(fs, "mkdirSync");
      expect(() => getStorageProvider()).toThrowError(StorageConfigurationError);
      expect(() => getStorageProvider()).toThrow(
        "Image storage is not configured on this server. Set the Cloudinary variables."
      );
      expect(mkdirSpy).not.toHaveBeenCalled();

      const resp = authErrorResponse(
        new StorageConfigurationError(
          "Image storage is not configured on this server. Set the Cloudinary variables."
        )
      );
      expect(resp.status).toBe(503);
    } finally {
      process.env = snapshot;
    }
  });

  it("respects UPLOAD_DIR for local storage, handles write errors cleanly, and removes ENOENT leakage in authErrorResponse", async () => {
    const snapshot = { ...process.env };
    try {
      process.env.UPLOAD_DIR = "tmp-custom-uploads";
      expect(resolveUploadRoot()).toBe(path.resolve(process.cwd(), "tmp-custom-uploads"));

      const mkdirSpy = vi.spyOn(fs, "mkdirSync").mockImplementationOnce(() => {
        throw new Error("ENOENT: no such file or directory, mkdir '/var/task/public/uploads'");
      });
      const local = new LocalStorageProvider();
      const png = await makeTestPng(200, 120);
      await expect(local.saveImage(png, "test.png", { kind: "body" })).rejects.toThrow(
        /Could not save image to local upload storage/i
      );
      mkdirSpy.mockRestore();

      const sanitizedRes = authErrorResponse(
        new Error("ENOENT: no such file or directory, mkdir '/var/task/public/uploads/2026/12'")
      );
      expect(sanitizedRes.status).toBe(400);
      const body = (await sanitizedRes.json()) as { error: string };
      expect(body.error).not.toContain("ENOENT");
      expect(body.error).not.toContain("/var/task");
    } finally {
      process.env = snapshot;
    }
  });

  it("creates a Media record immediately for every upload kind (cover, body, avatar, general), deduplicates, and guards in-use deletion", async () => {
    const snapshot = { ...process.env };
    try {
      delete process.env.VERCEL;
      delete process.env.BLOB_READ_WRITE_TOKEN;
      process.env.STORAGE_PROVIDER = "cloudinary";
      process.env.CLOUDINARY_CLOUD_NAME = "demo-cloud";
      process.env.CLOUDINARY_API_KEY = "demo-key";
      process.env.CLOUDINARY_API_SECRET = "demo-secret";

      let callCount = 0;
      vi.spyOn(cloudinarySdk.uploader, "upload_stream").mockImplementation(((
        opts: unknown,
        cb: (err: Error | null, res?: Record<string, unknown>) => void
      ) => {
        callCount += 1;
        const stream = new PassThrough();
        const folder = (opts as { folder?: string })?.folder || "khabar-by-genz";
        const publicId = (opts as { public_id?: string })?.public_id || `asset-${callCount}`;
        stream.on("finish", () => {
          cb(null, {
            secure_url: `https://res.cloudinary.com/demo-cloud/image/upload/v1/${folder}/${publicId}.webp`,
            public_id: `${folder}/${publicId}`,
            bytes: 12000,
            format: "webp",
            width: 800,
            height: 500,
          });
        });
        return stream;
      }) as never);

      vi.spyOn(cloudinarySdk.uploader, "destroy").mockResolvedValue({ result: "ok" } as never);

      const coverAsset = await uploadMediaAsset(
        actor,
        await makeTestPng(1400, 800, 20, 40, 80),
        "cover.png",
        "image/png",
        "Cover alt",
        { kind: "cover" }
      );
      const bodyAsset = await uploadMediaAsset(
        actor,
        await makeTestPng(900, 600, 80, 40, 20),
        "body.png",
        "image/png",
        "Body alt",
        { kind: "body" }
      );
      const avatarPng = await makeTestPng(500, 500, 120, 60, 20);
      const avatarAsset = await uploadMediaAsset(
        actor,
        avatarPng,
        "avatar.png",
        "image/png",
        "Avatar",
        {
          kind: "avatar",
        }
      );
      const duplicateAvatar = await uploadMediaAsset(
        actor,
        avatarPng,
        "avatar-dup.png",
        "image/png",
        "Avatar",
        { kind: "avatar" }
      );
      const settingsAsset = await uploadMediaAsset(
        actor,
        await makeTestPng(300, 100, 230, 36, 45),
        "logo.png",
        "image/png",
        "Logo",
        { kind: "general" }
      );

      expect(callCount).toBe(4);
      expect(duplicateAvatar.deduplicated).toBe(true);
      expect(duplicateAvatar.id).toBe(avatarAsset.id);

      const totalMedia = await MediaModel.countDocuments();
      expect(totalMedia).toBe(4);

      await ArticleModel.create({
        title: "Media Guard Story",
        slug: "media-guard-story",
        excerpt: "Summary for media test.",
        body: `<p>Text <img src="${bodyAsset.url}" alt="Body"></p>`,
        category: "politiq",
        author: actor.id,
        heroImage: { src: coverAsset.url, alt: "Cover" },
        thumbnail: { src: coverAsset.url, alt: "Cover" },
        status: "published",
      });

      await expect(deleteMediaSafely(actor, coverAsset.id)).rejects.toThrow(/currently used/i);
      await expect(deleteMediaSafely(actor, bodyAsset.id)).rejects.toThrow(/currently used/i);
      await expect(deleteMediaSafely(actor, settingsAsset.id)).resolves.toEqual({ ok: true });
    } finally {
      process.env = snapshot;
    }
  });
});
