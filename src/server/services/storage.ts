import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { del, put } from "@vercel/blob";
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

interface OptimizedBuffers {
  uniqueId: string;
  year: string;
  month: string;
  webpBuffer: Buffer;
  avifBuffer: Buffer;
  thumbBuffer: Buffer;
  blurDataURL: string;
  width: number;
  height: number;
}

async function optimizeImageAssets(
  buffer: Buffer,
  originalName: string
): Promise<OptimizedBuffers> {
  const now = new Date();
  const year = String(now.getUTCFullYear());
  const month = String(now.getUTCMonth() + 1).padStart(2, "0");

  const safeStem =
    path
      .basename(originalName, path.extname(originalName))
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "image";
  const uniqueId = `${safeStem}-${crypto.randomBytes(5).toString("hex")}`;

  // Auto-rotate and omit .withMetadata() so EXIF/GPS tags are stripped cleanly by Sharp.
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

  return {
    uniqueId,
    year,
    month,
    webpBuffer,
    avifBuffer,
    thumbBuffer,
    blurDataURL: `data:image/webp;base64,${blurBuf.toString("base64")}`,
    width: meta.width ?? 0,
    height: meta.height ?? 0,
  };
}

/**
 * Development/local filesystem storage under `public/uploads/YYYY/MM/`.
 * Processed cleanly with Sharp into WebP + AVIF + 400px thumbnail + tiny blurDataURL.
 */
export class LocalStorageProvider implements StorageProvider {
  readonly name = "local";
  private readonly baseDir = path.join(process.cwd(), "public", "uploads");

  async saveImage(buffer: Buffer, originalName: string): Promise<StoredImageResult> {
    const assets = await optimizeImageAssets(buffer, originalName);
    const relFolder = path.posix.join("/uploads", assets.year, assets.month);
    const absFolder = path.join(this.baseDir, assets.year, assets.month);
    fs.mkdirSync(absFolder, { recursive: true });

    const mainFile = `${assets.uniqueId}.webp`;
    const avifFile = `${assets.uniqueId}.avif`;
    const thumbFile = `${assets.uniqueId}-thumb.webp`;

    await Promise.all([
      fs.promises.writeFile(path.join(absFolder, mainFile), assets.webpBuffer),
      fs.promises.writeFile(path.join(absFolder, avifFile), assets.avifBuffer),
      fs.promises.writeFile(path.join(absFolder, thumbFile), assets.thumbBuffer),
    ]);

    return {
      url: `${relFolder}/${mainFile}`,
      avifUrl: `${relFolder}/${avifFile}`,
      thumbUrl: `${relFolder}/${thumbFile}`,
      blurDataURL: assets.blurDataURL,
      width: assets.width,
      height: assets.height,
      size: assets.webpBuffer.length,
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
 * Signed REST uploader for Cloudinary using zero external SDK dependencies.
 */
export class CloudinaryStorageProvider implements StorageProvider {
  readonly name = "cloudinary";
  private readonly cloudName: string;
  private readonly apiKey: string;
  private readonly apiSecret: string;
  private readonly folder: string;

  constructor(config: { cloudName: string; apiKey: string; apiSecret: string; folder?: string }) {
    this.cloudName = config.cloudName;
    this.apiKey = config.apiKey;
    this.apiSecret = config.apiSecret;
    this.folder = config.folder || "khabar-by-genz";
  }

  private signParams(params: Record<string, string>): string {
    const base = Object.keys(params)
      .sort()
      .map((k) => `${k}=${params[k]}`)
      .join("&");
    return crypto.createHash("sha1").update(`${base}${this.apiSecret}`).digest("hex");
  }

  async saveImage(buffer: Buffer, originalName: string): Promise<StoredImageResult> {
    const assets = await optimizeImageAssets(buffer, originalName);
    const timestamp = String(Math.floor(Date.now() / 1000));
    const folder = `${this.folder}/${assets.year}/${assets.month}`;
    const publicId = assets.uniqueId;

    const signature = this.signParams({
      folder,
      public_id: publicId,
      timestamp,
    });

    const form = new FormData();
    form.append(
      "file",
      new Blob([new Uint8Array(assets.webpBuffer)], { type: "image/webp" }),
      `${publicId}.webp`
    );
    form.append("api_key", this.apiKey);
    form.append("timestamp", timestamp);
    form.append("folder", folder);
    form.append("public_id", publicId);
    form.append("signature", signature);

    const res = await fetch(`https://api.cloudinary.com/v1_1/${this.cloudName}/image/upload`, {
      method: "POST",
      body: form,
    });
    if (!res.ok) {
      throw new Error(`Cloudinary upload failed (${res.status}).`);
    }
    const payload = (await res.json()) as { secure_url?: string };
    const url = payload.secure_url || "";
    if (!url) {
      throw new Error("Cloudinary upload did not return a secure URL.");
    }

    const avifUrl = url.replace("/upload/", "/upload/f_avif/");
    const thumbUrl = url.replace("/upload/", "/upload/c_fill,w_640,h_400,f_webp/");

    return {
      url,
      avifUrl,
      thumbUrl,
      blurDataURL: assets.blurDataURL,
      width: assets.width,
      height: assets.height,
      size: assets.webpBuffer.length,
      mime: "image/webp",
    };
  }

  async deleteImage(publicUrl: string): Promise<void> {
    if (!publicUrl.includes("res.cloudinary.com")) return;
    const match = publicUrl.match(/\/upload\/(?:v\d+\/)?(.+?)(?:\.[a-z0-9]+)?$/i);
    if (!match?.[1]) return;
    const publicId = match[1];
    const timestamp = String(Math.floor(Date.now() / 1000));
    const signature = this.signParams({ public_id: publicId, timestamp });

    const form = new FormData();
    form.append("public_id", publicId);
    form.append("api_key", this.apiKey);
    form.append("timestamp", timestamp);
    form.append("signature", signature);

    await fetch(`https://api.cloudinary.com/v1_1/${this.cloudName}/image/destroy`, {
      method: "POST",
      body: form,
    }).catch(() => {});
  }
}

/**
 * AWS Signature v4 S3-compatible uploader (Cloudflare R2 / AWS S3 / DigitalOcean Spaces)
 * built with native Node `crypto` + `fetch`.
 */
export class R2StorageProvider implements StorageProvider {
  readonly name = "r2";
  private readonly endpoint: URL;
  private readonly bucket: string;
  private readonly accessKeyId: string;
  private readonly secretAccessKey: string;
  private readonly publicBaseUrl: string;
  private readonly region: string;

  constructor(config: {
    endpoint: string;
    bucket: string;
    accessKeyId: string;
    secretAccessKey: string;
    publicBaseUrl: string;
    region?: string;
  }) {
    this.endpoint = new URL(config.endpoint.replace(/\/+$/, ""));
    this.bucket = config.bucket;
    this.accessKeyId = config.accessKeyId;
    this.secretAccessKey = config.secretAccessKey;
    this.publicBaseUrl = config.publicBaseUrl.replace(/\/+$/, "");
    this.region = config.region || "auto";
  }

  private hmac(key: crypto.BinaryLike, data: string): Buffer {
    return crypto.createHmac("sha256", key).update(data).digest();
  }

  private async signedRequest(
    method: "PUT" | "DELETE",
    key: string,
    body?: Buffer,
    contentType?: string
  ) {
    const cleanKey = key.replace(/^\/+/, "");
    const targetUrl = new URL(`${this.endpoint.origin}/${this.bucket}/${cleanKey}`);
    const now = new Date();
    const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
    const dateStamp = amzDate.slice(0, 8);
    const payloadHash = crypto
      .createHash("sha256")
      .update(body ?? Buffer.alloc(0))
      .digest("hex");

    const signedHeaders = contentType
      ? "content-type;host;x-amz-content-sha256;x-amz-date"
      : "host;x-amz-content-sha256;x-amz-date";

    const canonicalHeaders =
      (contentType ? `content-type:${contentType}\n` : "") +
      `host:${targetUrl.host}\n` +
      `x-amz-content-sha256:${payloadHash}\n` +
      `x-amz-date:${amzDate}\n`;

    const canonicalRequest = [
      method,
      targetUrl.pathname,
      "",
      canonicalHeaders,
      signedHeaders,
      payloadHash,
    ].join("\n");

    const credentialScope = `${dateStamp}/${this.region}/s3/aws4_request`;
    const stringToSign = [
      "AWS4-HMAC-SHA256",
      amzDate,
      credentialScope,
      crypto.createHash("sha256").update(canonicalRequest).digest("hex"),
    ].join("\n");

    const kDate = this.hmac(`AWS4${this.secretAccessKey}`, dateStamp);
    const kRegion = this.hmac(kDate, this.region);
    const kService = this.hmac(kRegion, "s3");
    const kSigning = this.hmac(kService, "aws4_request");
    const signature = crypto.createHmac("sha256", kSigning).update(stringToSign).digest("hex");

    const headers: Record<string, string> = {
      host: targetUrl.host,
      "x-amz-date": amzDate,
      "x-amz-content-sha256": payloadHash,
      Authorization: `AWS4-HMAC-SHA256 Credential=${this.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
    };
    if (contentType) headers["content-type"] = contentType;

    const res = await fetch(targetUrl.toString(), {
      method,
      headers,
      body: body ? new Uint8Array(body) : undefined,
    });
    if (!res.ok) {
      throw new Error(`R2 storage ${method} failed (${res.status}).`);
    }
  }

  async saveImage(buffer: Buffer, originalName: string): Promise<StoredImageResult> {
    const assets = await optimizeImageAssets(buffer, originalName);
    const prefix = `uploads/${assets.year}/${assets.month}/${assets.uniqueId}`;

    const mainKey = `${prefix}.webp`;
    const avifKey = `${prefix}.avif`;
    const thumbKey = `${prefix}-thumb.webp`;

    await Promise.all([
      this.signedRequest("PUT", mainKey, assets.webpBuffer, "image/webp"),
      this.signedRequest("PUT", avifKey, assets.avifBuffer, "image/avif"),
      this.signedRequest("PUT", thumbKey, assets.thumbBuffer, "image/webp"),
    ]);

    return {
      url: `${this.publicBaseUrl}/${mainKey}`,
      avifUrl: `${this.publicBaseUrl}/${avifKey}`,
      thumbUrl: `${this.publicBaseUrl}/${thumbKey}`,
      blurDataURL: assets.blurDataURL,
      width: assets.width,
      height: assets.height,
      size: assets.webpBuffer.length,
      mime: "image/webp",
    };
  }

  async deleteImage(publicUrl: string): Promise<void> {
    if (!publicUrl.startsWith(this.publicBaseUrl)) return;
    const key = publicUrl.slice(this.publicBaseUrl.length).replace(/^\/+/, "");
    const stem = key.replace(/\.webp$/, "");
    await Promise.all(
      [key, `${stem}.avif`, `${stem}-thumb.webp`].map((candidate) =>
        this.signedRequest("DELETE", candidate).catch(() => {})
      )
    );
  }
}

/**
 * Production Vercel Blob uploader (`STORAGE_PROVIDER=blob` or `STORAGE_DRIVER=blob`).
 * Stores optimized WebP, AVIF, and thumbnail variants on Vercel Blob public CDN.
 */
export class VercelBlobStorageProvider implements StorageProvider {
  readonly name = "blob";
  private readonly token: string;

  constructor(token: string) {
    this.token = token;
  }

  async saveImage(buffer: Buffer, originalName: string): Promise<StoredImageResult> {
    const assets = await optimizeImageAssets(buffer, originalName);
    const prefix = `uploads/${assets.year}/${assets.month}/${assets.uniqueId}`;

    const [mainBlob, avifBlob, thumbBlob] = await Promise.all([
      put(`${prefix}.webp`, assets.webpBuffer, {
        access: "public",
        contentType: "image/webp",
        addRandomSuffix: false,
        token: this.token,
      }),
      put(`${prefix}.avif`, assets.avifBuffer, {
        access: "public",
        contentType: "image/avif",
        addRandomSuffix: false,
        token: this.token,
      }),
      put(`${prefix}-thumb.webp`, assets.thumbBuffer, {
        access: "public",
        contentType: "image/webp",
        addRandomSuffix: false,
        token: this.token,
      }),
    ]);

    return {
      url: mainBlob.url,
      avifUrl: avifBlob.url,
      thumbUrl: thumbBlob.url,
      blurDataURL: assets.blurDataURL,
      width: assets.width,
      height: assets.height,
      size: assets.webpBuffer.length,
      mime: "image/webp",
    };
  }

  async deleteImage(publicUrl: string): Promise<void> {
    if (!publicUrl.includes("blob.vercel-storage.com")) return;
    const stem = publicUrl.replace(/\.webp(?:\?.*)?$/, "");
    await del([publicUrl, `${stem}.avif`, `${stem}-thumb.webp`], {
      token: this.token,
    }).catch(() => {});
  }
}

export function getStorageProvider(): StorageProvider {
  const driver = (process.env.STORAGE_PROVIDER || process.env.STORAGE_DRIVER || "")
    .trim()
    .toLowerCase();

  const blobToken = process.env.BLOB_READ_WRITE_TOKEN?.trim();

  const r2Endpoint = process.env.R2_ENDPOINT?.trim();
  const r2Bucket = process.env.R2_BUCKET?.trim();
  const r2Access = process.env.R2_ACCESS_KEY_ID?.trim();
  const r2Secret = process.env.R2_SECRET_ACCESS_KEY?.trim();
  const r2BaseUrl = process.env.R2_PUBLIC_BASE_URL?.trim();

  const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const cloudKey = process.env.CLOUDINARY_API_KEY?.trim();
  const cloudSecret = process.env.CLOUDINARY_API_SECRET?.trim();

  if (driver === "local") {
    return new LocalStorageProvider();
  }

  if (driver === "blob" || (!driver && blobToken)) {
    if (!blobToken) {
      throw new Error("STORAGE_PROVIDER=blob requires BLOB_READ_WRITE_TOKEN.");
    }
    return new VercelBlobStorageProvider(blobToken);
  }

  if (driver === "r2" || (!driver && r2Endpoint && r2Bucket && r2Access && r2Secret && r2BaseUrl)) {
    if (!r2Endpoint || !r2Bucket || !r2Access || !r2Secret || !r2BaseUrl) {
      throw new Error(
        "STORAGE_DRIVER=r2 requires R2_ENDPOINT, R2_BUCKET, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, and R2_PUBLIC_BASE_URL."
      );
    }
    return new R2StorageProvider({
      endpoint: r2Endpoint,
      bucket: r2Bucket,
      accessKeyId: r2Access,
      secretAccessKey: r2Secret,
      publicBaseUrl: r2BaseUrl,
      region: process.env.R2_REGION?.trim() || "auto",
    });
  }

  if (driver === "cloudinary" || (!driver && cloudName && cloudKey && cloudSecret)) {
    if (!cloudName || !cloudKey || !cloudSecret) {
      throw new Error(
        "STORAGE_DRIVER=cloudinary requires CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET."
      );
    }
    return new CloudinaryStorageProvider({
      cloudName,
      apiKey: cloudKey,
      apiSecret: cloudSecret,
      folder: process.env.CLOUDINARY_FOLDER?.trim() || "khabar-by-genz",
    });
  }

  return new LocalStorageProvider();
}
