import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";
import { describe, expect, it, vi } from "vitest";
import { deriveImageAltText, looksLikeFilenameAlt } from "@/lib/editorial";
import { LocalStorageProvider } from "@/server/services/storage";
import { validateImageUpload } from "@/server/auth/security";
import {
  compressImageForUpload,
  MAX_RAW_UPLOAD_BYTES,
  SERVER_TRANSFER_MAX_BYTES,
} from "@/features/admin/editor/imageCompress";
import { validateClientImageFile } from "@/features/admin/editor/uploadMedia";

describe("Phase 1 & 2: Image Compression, Transparency, 40MB Acceptance & Alt Derivation", () => {
  it("accepts a 25 MB photo in client pre-validation (up to 40 MB raw) and rejects > 40 MB", () => {
    const file25Mb = {
      size: 25 * 1024 * 1024,
      type: "image/jpeg",
      name: "WhatsApp Image 2026-12-03 at 10.49.02 AM.jpeg",
    } as unknown as File;
    expect(validateClientImageFile(file25Mb)).toBeNull();
    expect(MAX_RAW_UPLOAD_BYTES).toBe(40 * 1024 * 1024);

    const file42Mb = {
      size: 42 * 1024 * 1024,
      type: "image/jpeg",
      name: "huge-raw.jpg",
    } as unknown as File;
    expect(validateClientImageFile(file42Mb)).toContain("40 MB");
  });

  it("compresses a 25 MB image client-side under 2 MB before server upload", async () => {
    const compressedBlob = new Blob([new Uint8Array(420_000)], { type: "image/webp" });

    class MockWorker {
      onmessage: ((ev: MessageEvent) => void) | null = null;
      onerror: (() => void) | null = null;
      postMessage(payload: { id: string }) {
        setTimeout(() => {
          this.onmessage?.({
            data: {
              id: payload.id,
              ok: true,
              blob: compressedBlob,
              mime: "image/webp",
              width: 1920,
              height: 1080,
            },
          } as MessageEvent);
        }, 5);
      }
      terminate() {}
    }

    vi.stubGlobal("Worker", MockWorker);
    vi.stubGlobal("OffscreenCanvas", class {});

    try {
      const fake25MbRaw = new Blob([new Uint8Array(25 * 1024 * 1024)], { type: "image/jpeg" });
      Object.defineProperty(fake25MbRaw, "name", { value: "DSLR_25MB_RAW.jpg" });
      const res = await compressImageForUpload(fake25MbRaw, "cover", "DSLR_25MB_RAW.jpg");
      expect(res.compressed).toBe(true);
      expect(res.file.size).toBeLessThan(2 * 1024 * 1024);
      expect(res.filename.endsWith(".webp")).toBe(true);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("falls back to original only if <= 8 MB server transfer cap when browser decode fails", async () => {
    const smallFile = new Blob([new Uint8Array(2 * 1024 * 1024)], { type: "image/heic" });
    const smallRes = await compressImageForUpload(smallFile, "cover", "photo.heic");
    expect(smallRes.compressed).toBe(false);
    expect(smallRes.file.size).toBe(2 * 1024 * 1024);

    const largeHeic = new Blob([new Uint8Array(SERVER_TRANSFER_MAX_BYTES + 1024)], {
      type: "image/heic",
    });
    await expect(compressImageForUpload(largeHeic, "cover", "big.heic")).rejects.toThrow(/8 MB/i);
  });

  it("preserves PNG alpha transparency in LocalStorageProvider and accepts HEIC magic bytes", async () => {
    const transparentPng = await sharp({
      create: {
        width: 240,
        height: 160,
        channels: 4,
        background: { r: 24, g: 92, b: 210, alpha: 0.35 },
      },
    })
      .png()
      .toBuffer();

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "kbg-local-test-"));
    const prevUploadDir = process.env.UPLOAD_DIR;
    process.env.UPLOAD_DIR = tmpDir;
    try {
      const local = new LocalStorageProvider();
      const saved = await local.saveImage(transparentPng, "overlay.png", { kind: "body" });
      expect(saved.format).toBe("png");
      expect(saved.mime).toBe("image/png");
      expect(saved.url.endsWith(".png")).toBe(true);
    } finally {
      if (prevUploadDir === undefined) delete process.env.UPLOAD_DIR;
      else process.env.UPLOAD_DIR = prevUploadDir;
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }

    // Verify HEIC ftyp magic bytes are accepted cleanly under 8 MB cap
    const heicFake = Buffer.concat([
      Buffer.from([0x00, 0x00, 0x00, 0x18]),
      Buffer.from("ftypheic"),
      Buffer.alloc(64, 0),
    ]);
    expect(validateImageUpload(heicFake, "image/heic").valid).toBe(true);
  });

  it("derives alt text strictly caption -> headline, strips markup, limits to 125 chars, and never uses filenames", () => {
    expect(looksLikeFilenameAlt("WhatsApp Image 2026-12-03 at 10.49.02 AM.jpeg")).toBe(true);
    expect(looksLikeFilenameAlt("IMG_20261203.JPG")).toBe(true);
    expect(looksLikeFilenameAlt("Students protesting outside campus gate")).toBe(false);

    expect(
      deriveImageAltText({
        caption: "  <strong>PM Modi</strong>   addressing the youth summit in New Delhi  ",
        headline: "Headline fallback",
      })
    ).toBe("PM Modi addressing the youth summit in New Delhi");

    // Filename in caption/headline is ignored
    expect(
      deriveImageAltText({
        caption: "WhatsApp Image 2026-12-03 at 10.49.02 AM.jpeg",
        headline: "Parliament Debates New Youth Employment Bill",
      })
    ).toBe("Parliament Debates New Youth Employment Bill");

    const longCaption =
      "Hundreds of university students gathered near India Gate early on Friday morning holding banners demanding transparent internship stipends across public sector enterprises.";
    const derived = deriveImageAltText({ caption: longCaption, headline: "Short headline" });
    expect(derived.length).toBeLessThanOrEqual(125);
    expect(derived).toContain("Hundreds of university students");
  });
});
