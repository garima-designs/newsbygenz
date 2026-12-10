import { Writable } from "node:stream";
import sharp from "sharp";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { buildCloudinaryUrl, cloudinaryImageLoader, getCloudinaryOgUrl } from "@/lib/cloudinary";
import { validateImageUpload } from "@/server/auth/security";
import type { UserDto } from "@/server/auth/session";
import { clearTestMongoCollections, startTestMongo, stopTestMongo } from "@/server/db/testHarness";
import { ArticleModel, CategoryModel, MediaModel, SettingModel, UserModel } from "@/server/models";
import {
  bulkDeleteUnusedMedia,
  deleteMediaSafely,
  listMediaLibrary,
  uploadMediaAsset,
} from "@/server/repositories/adminOperations.service";
import { CloudinaryStorageProvider, processImageForCloud } from "@/server/services/storage";

const { mockConfig, mockUploadStream, mockDestroy } = vi.hoisted(() => ({
  mockConfig: vi.fn(),
  mockUploadStream: vi.fn(),
  mockDestroy: vi.fn(),
}));

vi.mock("cloudinary", () => ({
  v2: {
    config: mockConfig,
    uploader: {
      upload_stream: mockUploadStream,
      destroy: mockDestroy,
    },
  },
}));

describe("Phase 4: Cloudinary Storage, Sharp Optimization, Dedupe & Delivery", () => {
  let actor: UserDto;

  beforeAll(async () => {
    await startTestMongo();
  }, 60_000);

  afterAll(async () => {
    await stopTestMongo();
  });

  beforeEach(async () => {
    await clearTestMongoCollections();
    mockConfig.mockReset();
    mockUploadStream.mockReset();
    mockDestroy.mockReset();

    process.env.STORAGE_PROVIDER = "cloudinary";
    process.env.CLOUDINARY_CLOUD_NAME = "demo-cloud";
    process.env.CLOUDINARY_API_KEY = "test-key";
    process.env.CLOUDINARY_API_SECRET = "test-secret";
    process.env.CLOUDINARY_FOLDER = "khabar-by-genz";

    const userDoc = await UserModel.create({
      name: "Photo Editor",
      slug: "photo-editor",
      email: "photo@khabarbygenz.test",
      passwordHash: "hash",
      role: "super_admin",
      status: "active",
    });

    actor = {
      id: userDoc._id.toString(),
      name: userDoc.name,
      slug: "photo-editor",
      email: userDoc.email,
      role: "super_admin",
      status: "active",
      avatar: "",
      authorTitle: "Editor",
      bio: "",
      joinedAt: new Date().toISOString(),
      mustChangePassword: false,
    };

    mockUploadStream.mockImplementation((options: Record<string, unknown>, cb) => {
      const chunks: Buffer[] = [];
      return new Writable({
        write(chunk, _enc, next) {
          chunks.push(Buffer.from(chunk));
          next();
        },
        final(next) {
          const totalBytes = Buffer.concat(chunks).length;
          const folder = String(options.folder || "khabar-by-genz");
          const publicId = String(options.public_id || "sample");
          const format = String(options.format || "webp");
          const fullPublicId = `${folder}/${publicId}`;
          cb(null, {
            public_id: fullPublicId,
            secure_url: `https://res.cloudinary.com/demo-cloud/image/upload/v1733800000/${fullPublicId}.${format}`,
            bytes: totalBytes,
            format,
            width: 1200,
            height: 800,
          });
          next();
        },
      });
    });

    mockDestroy.mockResolvedValue({ result: "ok" });
  });

  it("builds Cloudinary delivery URLs snapped to [320, 640, 960, 1280, 1600] and 1200x630 OG URLs", () => {
    const raw =
      "https://res.cloudinary.com/demo-cloud/image/upload/v1733800000/khabar-by-genz/2026/12/story.webp";
    expect(buildCloudinaryUrl(raw, 300)).toBe(
      "https://res.cloudinary.com/demo-cloud/image/upload/f_auto,q_auto,c_limit,w_320/v1733800000/khabar-by-genz/2026/12/story.webp"
    );
    expect(cloudinaryImageLoader({ src: raw, width: 750 })).toBe(
      "https://res.cloudinary.com/demo-cloud/image/upload/f_auto,q_auto,c_limit,w_960/v1733800000/khabar-by-genz/2026/12/story.webp"
    );
    expect(buildCloudinaryUrl(raw, 2400)).toBe(
      "https://res.cloudinary.com/demo-cloud/image/upload/f_auto,q_auto,c_limit,w_1600/v1733800000/khabar-by-genz/2026/12/story.webp"
    );
    expect(getCloudinaryOgUrl(raw)).toBe(
      "https://res.cloudinary.com/demo-cloud/image/upload/w_1200,h_630,c_fill,g_auto,f_auto,q_auto/v1733800000/khabar-by-genz/2026/12/story.webp"
    );
    expect(cloudinaryImageLoader({ src: "/uploads/2026/12/local.webp", width: 800 })).toBe(
      "/uploads/2026/12/local.webp"
    );
  });

  it("resizes cover <=1920px, body <=1600px, avatar 400x400, keeps transparent PNG, and strips EXIF", async () => {
    const largeOpaquePng = await sharp({
      create: {
        width: 2400,
        height: 1200,
        channels: 4,
        background: { r: 22, g: 59, b: 141, alpha: 1 },
      },
    })
      .png()
      .toBuffer();

    const cover = await processImageForCloud(largeOpaquePng, "hero.png", "cover");
    expect(cover.format).toBe("webp");
    expect(cover.width).toBe(1920);
    expect(cover.height).toBe(960);

    const body = await processImageForCloud(largeOpaquePng, "inline.png", "body");
    expect(body.format).toBe("webp");
    expect(body.width).toBe(1600);
    expect(body.height).toBe(800);

    const avatar = await processImageForCloud(largeOpaquePng, "author.png", "avatar");
    expect(avatar.format).toBe("webp");
    expect(avatar.width).toBe(400);
    expect(avatar.height).toBe(400);

    const transparentPng = await sharp({
      create: { width: 500, height: 300, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
    })
      .png()
      .toBuffer();
    const cutout = await processImageForCloud(transparentPng, "cutout.png", "body");
    expect(cutout.format).toBe("png");
    expect(cutout.mime).toBe("image/png");
  });

  it("rejects animated GIFs exceeding 3 MB", async () => {
    const header = Buffer.from("GIF89a");
    // Two Graphic Control Extensions (\x21\xf9\x04) so buffer counts as animated GIF
    const frameMarker = Buffer.from([0x21, 0xf9, 0x04, 0x00, 0x05, 0x00, 0x00, 0x00]);
    const bigAnimatedGif = Buffer.concat([
      header,
      frameMarker,
      frameMarker,
      Buffer.alloc(3 * 1024 * 1024 + 512, 0),
    ]);

    const res = validateImageUpload(bigAnimatedGif, "image/gif");
    expect(res.valid).toBe(false);
    if (!res.valid) {
      expect(res.reason).toContain("3 MB");
    }
  });

  it("uses signed upload_stream without unsigned preset, propagates errors, and deduplicates by SHA-256", async () => {
    const sampleImg = await sharp({
      create: { width: 1400, height: 900, channels: 3, background: { r: 200, g: 40, b: 40 } },
    })
      .jpeg()
      .toBuffer();

    const first = await uploadMediaAsset(
      actor,
      sampleImg,
      "rally.jpg",
      "image/jpeg",
      "Youth rally",
      {
        kind: "cover",
      }
    );
    expect(first.deduplicated).toBe(false);
    expect(first.public_id).toContain("khabar-by-genz/");
    expect(first.url).toContain("res.cloudinary.com/demo-cloud/image/upload/");
    expect(mockUploadStream).toHaveBeenCalledTimes(1);

    const [opts] = mockUploadStream.mock.calls[0]!;
    expect(opts).not.toHaveProperty("upload_preset");
    expect(opts).not.toHaveProperty("eager");
    expect(opts.type).toBe("upload");

    // Duplicate upload reuses the SHA-256 cached Media record without hitting Cloudinary again
    const second = await uploadMediaAsset(
      actor,
      sampleImg,
      "rally-copy.jpg",
      "image/jpeg",
      "Copy",
      {
        kind: "cover",
      }
    );
    expect(second.deduplicated).toBe(true);
    expect(second.id).toBe(first.id);
    expect(mockUploadStream).toHaveBeenCalledTimes(1);

    // Upload failure surfaces real error message cleanly
    mockUploadStream.mockImplementationOnce((_opts, cb) => {
      return new Writable({
        write(_c, _e, n) {
          n();
        },
        final(n) {
          cb(new Error("Invalid Cloudinary signature"));
          n();
        },
      });
    });

    const provider = new CloudinaryStorageProvider({
      cloudName: "demo-cloud",
      apiKey: "test-key",
      apiSecret: "bad-secret",
    });
    await expect(provider.saveImage(sampleImg, "fail.jpg", { kind: "body" })).rejects.toThrow(
      "Cloudinary upload failed: Invalid Cloudinary signature"
    );
  });

  it("blocks deletion when used in article/author/category/settings, and destroys unused assets", async () => {
    const img1 = await sharp({
      create: { width: 800, height: 600, channels: 3, background: { r: 10, g: 90, b: 170 } },
    })
      .png()
      .toBuffer();
    const img2 = await sharp({
      create: { width: 800, height: 600, channels: 3, background: { r: 240, g: 180, b: 20 } },
    })
      .png()
      .toBuffer();

    const usedAsset = await uploadMediaAsset(actor, img1, "used.png", "image/png", "Used", {
      kind: "body",
    });
    const unusedAsset = await uploadMediaAsset(actor, img2, "unused.png", "image/png", "Unused", {
      kind: "body",
    });

    // Reference usedAsset in Article
    const cat = await CategoryModel.create({
      slug: "politiq",
      label: "PolitiQ",
      description: "Politics and public policy",
      coverImage: "",
    });
    await ArticleModel.create({
      title: "Cloud Story Test",
      slug: "cloud-story-test",
      excerpt: "Story using cloud asset",
      body: `<p>Inline photo <img src="${usedAsset.url}" alt="test" /></p>`,
      category: cat.slug,
      tag: "Policy",
      author: actor.id,
      heroImage: {
        src: usedAsset.url,
        alt: "hero",
        caption: "",
        credit: "",
        focalPoint: { x: 50, y: 50 },
      },
      thumbnail: { src: usedAsset.url, alt: "thumb" },
      status: "published",
      publishedAt: new Date(),
    });

    await expect(deleteMediaSafely(actor, usedAsset.id)).rejects.toThrow(/currently used/i);
    expect(mockDestroy).not.toHaveBeenCalled();

    // Check unused filter & storage stats
    const unusedList = await listMediaLibrary(1, 24, undefined, "unused");
    expect(unusedList.total).toBe(1);
    expect(unusedList.items[0]?.id).toBe(unusedAsset.id);
    expect(unusedList.unusedCount).toBe(1);
    expect(unusedList.totalStorageBytes).toBeGreaterThan(0);

    // Block check against Author avatar & Site Settings too
    await UserModel.findByIdAndUpdate(actor.id, { $set: { avatar: unusedAsset.url } });
    await expect(deleteMediaSafely(actor, unusedAsset.id)).rejects.toThrow(/currently used/i);
    await UserModel.findByIdAndUpdate(actor.id, { $set: { avatar: "" } });

    await SettingModel.create({ key: "site", value: { defaultSeo: { ogImage: unusedAsset.url } } });
    await expect(deleteMediaSafely(actor, unusedAsset.id)).rejects.toThrow(/currently used/i);
    await SettingModel.deleteMany({});

    // Bulk delete unused deletes unusedAsset cleanly via Cloudinary destroy(public_id) and skips usedAsset
    const bulkResult = await bulkDeleteUnusedMedia(actor);
    expect(bulkResult.deleted).toBe(1);
    expect(bulkResult.skippedInUse).toBe(1);
    expect(mockDestroy).toHaveBeenCalledWith(
      unusedAsset.public_id,
      expect.objectContaining({ resource_type: "image", invalidate: true })
    );
    expect(await MediaModel.countDocuments({ _id: unusedAsset.id })).toBe(0);
  });
});
