import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import sharp from "sharp";

export interface StoredImageResult {
  url: string;
  avifUrl: string;
  thumbUrl: string;
  blurDataURL: string;
  width: number;
  height: number;
  size: number;
  mime: string;
}

export interface StorageProvider {
  readonly name: string;
  saveImage(buffer: Buffer, originalName: string): Promise<StoredImageResult>;
  deleteImage(publicUrl: string): Promise<void>;
}

/**
 * Development/local filesystem storage under `public/uploads/YYYY/MM/`.
 * Processed cleanly with Sharp into WebP + AVIF + 400px thumbnail + tiny blurDataURL.
 */
export class LocalStorageProvider implements StorageProvider {
  readonly name = "local";
  private readonly baseDir = path.join(process.cwd(), "public", "uploads");

  async saveImage(buffer: Buffer, originalName: string): Promise<StoredImageResult> {
    const now = new Date();
    const year = String(now.getUTCFullYear());
    const month = String(now.getUTCMonth() + 1).padStart(2, "0");
    const relFolder = path.posix.join("/uploads", year, month);
    const absFolder = path.join(this.baseDir, year, month);
    fs.mkdirSync(absFolder, { recursive: true });

    const safeStem =
      path
        .basename(originalName, path.extname(originalName))
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 48) || "image";
    const uniqueId = `${safeStem}-${crypto.randomBytes(5).toString("hex")}`;

    const image = sharp(buffer).rotate();
    const resizedMain = image.clone().resize({ width: 1920, withoutEnlargement: true });
    const webpBuffer = await resizedMain.clone().webp({ quality: 84 }).toBuffer();
    const avifBuffer = await resizedMain.clone().avif({ quality: 65 }).toBuffer();
    const thumbBuffer = await image
      .clone()
      .resize(640, 400, { fit: "cover", position: "attention", withoutEnlargement: true })
      .webp({ quality: 80 })
      .toBuffer();

    const meta = await sharp(webpBuffer).metadata();
    const blurBuf = await sharp(webpBuffer)
      .resize(16, 10, { fit: "fill" })
      .webp({ quality: 45 })
      .toBuffer();

    const mainFile = `${uniqueId}.webp`;
    const avifFile = `${uniqueId}.avif`;
    const thumbFile = `${uniqueId}-thumb.webp`;

    await Promise.all([
      fs.promises.writeFile(path.join(absFolder, mainFile), webpBuffer),
      fs.promises.writeFile(path.join(absFolder, avifFile), avifBuffer),
      fs.promises.writeFile(path.join(absFolder, thumbFile), thumbBuffer),
    ]);

    return {
      url: `${relFolder}/${mainFile}`,
      avifUrl: `${relFolder}/${avifFile}`,
      thumbUrl: `${relFolder}/${thumbFile}`,
      blurDataURL: `data:image/webp;base64,${blurBuf.toString("base64")}`,
      width: meta.width ?? 0,
      height: meta.height ?? 0,
      size: webpBuffer.length,
      mime: "image/webp",
    };
  }

  async deleteImage(publicUrl: string): Promise<void> {
    if (!publicUrl.startsWith("/uploads/")) return;
    const target = path.join(process.cwd(), "public", publicUrl);
    const stem = target.replace(/\.webp$/, "");
    for (const candidate of [target, `${stem}.avif`, `${stem}-thumb.webp`]) {
      await fs.promises.unlink(candidate).catch(() => {});
    }
  }
}

/**
 * TODO (Production Object Storage):
 * Implement S3StorageProvider (using `@aws-sdk/client-s3` + `S3_BUCKET`, `S3_REGION`, `S3_PUBLIC_BASE_URL`)
 * or CloudinaryStorageProvider (`CLOUDINARY_URL`) implementing `StorageProvider`, then switch
 * `getStorageProvider()` when `process.env.STORAGE_DRIVER === "s3"`.
 */
export function getStorageProvider(): StorageProvider {
  return new LocalStorageProvider();
}
