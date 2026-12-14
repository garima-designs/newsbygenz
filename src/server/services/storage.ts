import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { del, put } from "@vercel/blob";
import { v2 as cloudinary } from "cloudinary";
import sharp from "sharp";
import { buildCloudinaryUrl } from "@/lib/cloudinary";

export type ImageAssetKind = "cover" | "body" | "avatar" | "general";

export interface StorageSaveOptions {
  kind?: ImageAssetKind;
}

export interface StoredImageResult {
  url: string;
  secureUrl?: string;
  publicId?: string;
  avifUrl: string;
  thumbUrl: string;
  blurDataURL: string;
  width: number;
  height: number;
  size: number;
  bytes?: number;
  mime: string;
  format?: string;
}

export interface StorageProvider {
  readonly name: string;
  saveImage(
    buffer: Buffer,
    originalName: string,
    options?: StorageSaveOptions
  ): Promise<StoredImageResult>;
  deleteImage(publicUrl: string, publicId?: string): Promise<void>;
}

export interface SingleCloudAsset {
  uniqueId: string;
  year: string;
  month: string;
  buffer: Buffer;
  format: "webp" | "png";
  mime: "image/webp" | "image/png";
  blurDataURL: string;
  width: number;
  height: number;
}

export class StorageConfigurationError extends Error {
  readonly status = 503;

  constructor(message: string) {
    super(message);
    this.name = "StorageConfigurationError";
  }
}

export function resolveUploadRoot(): string {
  const configured = process.env.UPLOAD_DIR?.trim();
  return configured
    ? path.resolve(process.cwd(), configured)
    : path.join(process.cwd(), "public", "uploads");
}

const MAX_ANIMATED_GIF_BYTES = 3 * 1024 * 1024;

function buildSafeStem(originalName: string): { year: string; month: string; uniqueId: string } {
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
  return { year, month, uniqueId };
}

/**
 * Prepares a single space-optimized asset before uploading to Cloudinary:
 * - Rejects animated GIFs > 3 MB
 * - Auto-rotates and strips EXIF/GPS metadata
 * - Enforces edge limits: cover <= 1920px, body <= 1600px, avatar = 400x400
 * - Encodes WebP quality ~80, keeping PNG only if actual alpha transparency exists
 */
function translateImageDecodeError(err: unknown, originalName: string): Error {
  const msg = err instanceof Error ? err.message : String(err);
  if (/heif|heic|unsupported image format|bad seek|vips/i.test(msg)) {
    const isHeic = /\.hei[cf]$/i.test(originalName);
    return new Error(
      isHeic
        ? "This HEIC/HEIF photo could not be decoded by the server. Convert it to JPG or PNG and try again."
        : "The uploaded image file is corrupted or in an unsupported encoding. Try re-saving as JPG, PNG, or WebP."
    );
  }
  return err instanceof Error ? err : new Error("Failed to process uploaded image.");
}

export async function processImageForCloud(
  buffer: Buffer,
  originalName: string,
  kind: ImageAssetKind = "general"
): Promise<SingleCloudAsset> {
  let meta;
  try {
    meta = await sharp(buffer, { animated: true }).metadata();
  } catch (err) {
    throw translateImageDecodeError(err, originalName);
  }
  if (meta.format === "gif" && (meta.pages ?? 1) > 1 && buffer.length > MAX_ANIMATED_GIF_BYTES) {
    throw new Error("Animated GIF exceeds the 3 MB size limit.");
  }

  let keepPng = false;
  try {
    if (meta.hasAlpha) {
      const stats = await sharp(buffer).stats();
      const alphaChannel = stats.channels[3];
      keepPng = Boolean(alphaChannel && alphaChannel.min < 255);
    }

    // Auto-rotate and omit .withMetadata() so EXIF/GPS tags are stripped cleanly by Sharp.
    let pipeline = sharp(buffer).rotate();
    if (kind === "avatar") {
      pipeline = pipeline.resize(400, 400, {
        fit: "cover",
        position: "attention",
        withoutEnlargement: true,
      });
    } else {
      const maxEdge = kind === "cover" ? 1920 : 1600;
      pipeline = pipeline.resize({
        width: maxEdge,
        height: maxEdge,
        fit: "inside",
        withoutEnlargement: true,
      });
    }

    const format: "webp" | "png" = keepPng ? "png" : "webp";
    const mime: "image/webp" | "image/png" = keepPng ? "image/png" : "image/webp";
    const outputBuffer = keepPng
      ? await pipeline.png({ compressionLevel: 9, palette: true }).toBuffer()
      : await pipeline.webp({ quality: 80 }).toBuffer();

    const outMeta = await sharp(outputBuffer).metadata();
    const blurBuf = await sharp(outputBuffer)
      .resize(16, 10, { fit: "fill" })
      .webp({ quality: 45 })
      .toBuffer();

    const { year, month, uniqueId } = buildSafeStem(originalName);
    return {
      uniqueId,
      year,
      month,
      buffer: outputBuffer,
      format,
      mime,
      blurDataURL: `data:image/webp;base64,${blurBuf.toString("base64")}`,
      width: outMeta.width ?? 0,
      height: outMeta.height ?? 0,
    };
  } catch (err) {
    throw translateImageDecodeError(err, originalName);
  }
}

interface OptimizedBuffers {
  uniqueId: string;
  year: string;
  month: string;
  mainBuffer: Buffer;
  mainExt: "webp" | "png";
  mainMime: "image/webp" | "image/png";
  avifBuffer: Buffer;
  thumbBuffer: Buffer;
  blurDataURL: string;
  width: number;
  height: number;
}

async function optimizeImageAssets(
  buffer: Buffer,
  originalName: string,
  kind: ImageAssetKind = "general"
): Promise<OptimizedBuffers> {
  const inputMeta = await sharp(buffer, { animated: true }).metadata();
  if (
    inputMeta.format === "gif" &&
    (inputMeta.pages ?? 1) > 1 &&
    buffer.length > MAX_ANIMATED_GIF_BYTES
  ) {
    throw new Error("Animated GIF exceeds the 3 MB size limit.");
  }

  let keepPng = false;
  if (inputMeta.hasAlpha) {
    const stats = await sharp(buffer).stats();
    const alphaChannel = stats.channels[3];
    keepPng = Boolean(alphaChannel && alphaChannel.min < 255);
  }

  const { year, month, uniqueId } = buildSafeStem(originalName);

  // Auto-rotate and omit .withMetadata() so EXIF/GPS tags are stripped cleanly by Sharp.
  const image = sharp(buffer).rotate();
  const resizedMain =
    kind === "avatar"
      ? image
          .clone()
          .resize(400, 400, { fit: "cover", position: "attention", withoutEnlargement: true })
      : image.clone().resize({
          width: kind === "cover" ? 1920 : 1600,
          height: kind === "cover" ? 1920 : 1600,
          fit: "inside",
          withoutEnlargement: true,
        });
  const mainExt: "webp" | "png" = keepPng ? "png" : "webp";
  const mainMime: "image/webp" | "image/png" = keepPng ? "image/png" : "image/webp";
  const mainBuffer = keepPng
    ? await resizedMain.clone().png({ compressionLevel: 9, palette: true }).toBuffer()
    : await resizedMain.clone().webp({ quality: 80 }).toBuffer();
  const avifBuffer = await resizedMain.clone().avif({ quality: 65 }).toBuffer();
  const thumbBuffer = await image
    .clone()
    .resize(640, 400, { fit: "cover", position: "attention", withoutEnlargement: true })
    .webp({ quality: 80 })
    .toBuffer();

  const meta = await sharp(mainBuffer).metadata();
  const blurBuf = await sharp(mainBuffer)
    .resize(16, 10, { fit: "fill" })
    .webp({ quality: 45 })
    .toBuffer();

  return {
    uniqueId,
    year,
    month,
    mainBuffer,
    mainExt,
    mainMime,
    avifBuffer,
    thumbBuffer,
    blurDataURL: `data:image/webp;base64,${blurBuf.toString("base64")}`,
    width: meta.width ?? 0,
    height: meta.height ?? 0,
  };
}

/**
 * Development/EC2 local filesystem storage under `UPLOAD_DIR/YYYY/MM/` (defaults to `public/uploads`).
 * Processed cleanly with Sharp into WebP (or transparent PNG) + AVIF + thumbnail + blurDataURL.
 */
export class LocalStorageProvider implements StorageProvider {
  readonly name = "local";
  private readonly baseDir = resolveUploadRoot();

  async saveImage(
    buffer: Buffer,
    originalName: string,
    options?: StorageSaveOptions
  ): Promise<StoredImageResult> {
    const assets = await optimizeImageAssets(buffer, originalName, options?.kind ?? "general");
    const relFolder = path.posix.join("/uploads", assets.year, assets.month);
    const absFolder = path.join(this.baseDir, assets.year, assets.month);

    try {
      fs.mkdirSync(absFolder, { recursive: true });

      const mainFile = `${assets.uniqueId}.${assets.mainExt}`;
      const avifFile = `${assets.uniqueId}.avif`;
      const thumbFile = `${assets.uniqueId}-thumb.webp`;

      await Promise.all([
        fs.promises.writeFile(path.join(absFolder, mainFile), assets.mainBuffer),
        fs.promises.writeFile(path.join(absFolder, avifFile), assets.avifBuffer),
        fs.promises.writeFile(path.join(absFolder, thumbFile), assets.thumbBuffer),
      ]);

      return {
        url: `${relFolder}/${mainFile}`,
        secureUrl: `${relFolder}/${mainFile}`,
        avifUrl: `${relFolder}/${avifFile}`,
        thumbUrl: `${relFolder}/${thumbFile}`,
        blurDataURL: assets.blurDataURL,
        width: assets.width,
        height: assets.height,
        size: assets.mainBuffer.length,
        bytes: assets.mainBuffer.length,
        mime: assets.mainMime,
        format: assets.mainExt,
      };
    } catch (err) {
      console.error("[storage:local] Failed to write image to upload directory:", err);
      throw new Error(
        "Could not save image to local upload storage. Check folder permissions for UPLOAD_DIR."
      );
    }
  }

  async deleteImage(publicUrl: string): Promise<void> {
    if (!publicUrl.startsWith("/uploads/")) return;
    const rel = publicUrl.replace(/^\/uploads\//, "");
    const target = path.join(this.baseDir, rel);
    const stem = target.replace(/\.(webp|png)$/i, "");
    for (const candidate of [target, `${stem}.avif`, `${stem}-thumb.webp`]) {
      await fs.promises.unlink(candidate).catch(() => {});
    }
  }
}

/**
 * Official signed Cloudinary uploader (`upload_stream` / `destroy`) that processes and
 * uploads ONE single space-optimized asset without unsigned presets or eager variants.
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

  private configureSdk() {
    cloudinary.config({
      cloud_name: this.cloudName,
      api_key: this.apiKey,
      api_secret: this.apiSecret,
      secure: true,
    });
  }

  static extractPublicId(publicUrl: string): string {
    if (!publicUrl.includes("res.cloudinary.com")) return "";
    const idx = publicUrl.indexOf("/image/upload/");
    if (idx === -1) return "";
    let rest = publicUrl.slice(idx + "/image/upload/".length);
    const parts = rest.split("/");
    if (parts[0] && !/^v\d+$/.test(parts[0]) && /^[a-z]{1,4}_[^/]+/i.test(parts[0])) {
      rest = parts.slice(1).join("/");
    }
    rest = rest.replace(/^v\d+\//, "");
    return rest.replace(/\.[a-z0-9]+(?:\?.*)?$/i, "");
  }

  async saveImage(
    buffer: Buffer,
    originalName: string,
    options?: StorageSaveOptions
  ): Promise<StoredImageResult> {
    const processed = await processImageForCloud(buffer, originalName, options?.kind ?? "general");
    const folder = `${this.folder}/${processed.year}/${processed.month}`;
    const publicId = processed.uniqueId;

    this.configureSdk();

    const uploadResult = await new Promise<{
      secure_url: string;
      public_id: string;
      bytes: number;
      format: string;
      width: number;
      height: number;
    }>((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder,
          public_id: publicId,
          resource_type: "image",
          format: processed.format,
          type: "upload",
          overwrite: false,
          unique_filename: false,
        },
        (error, result) => {
          if (error) {
            reject(new Error(`Cloudinary upload failed: ${error.message || "Unknown SDK error"}`));
            return;
          }
          if (!result?.secure_url) {
            reject(new Error("Cloudinary upload did not return a secure_url."));
            return;
          }
          resolve({
            secure_url: result.secure_url,
            public_id: result.public_id,
            bytes: result.bytes ?? processed.buffer.length,
            format: result.format || processed.format,
            width: result.width || processed.width,
            height: result.height || processed.height,
          });
        }
      );
      stream.end(processed.buffer);
    });

    const canonicalUrl = uploadResult.secure_url;
    const thumbUrl = buildCloudinaryUrl(canonicalUrl, 320);

    return {
      url: canonicalUrl,
      secureUrl: canonicalUrl,
      publicId: uploadResult.public_id,
      avifUrl: "",
      thumbUrl,
      blurDataURL: processed.blurDataURL,
      width: uploadResult.width,
      height: uploadResult.height,
      size: uploadResult.bytes,
      bytes: uploadResult.bytes,
      mime: uploadResult.format === "png" ? "image/png" : "image/webp",
      format: uploadResult.format,
    };
  }

  async deleteImage(publicUrl: string, publicId?: string): Promise<void> {
    const targetPublicId = publicId?.trim() || CloudinaryStorageProvider.extractPublicId(publicUrl);
    if (!targetPublicId) return;

    this.configureSdk();
    const res = (await cloudinary.uploader.destroy(targetPublicId, {
      resource_type: "image",
      invalidate: true,
    })) as { result?: string } | undefined;

    if (res?.result && res.result !== "ok" && res.result !== "not found") {
      throw new Error(`Cloudinary destroy failed for ${targetPublicId}: ${res.result}`);
    }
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

  async saveImage(
    buffer: Buffer,
    originalName: string,
    options?: StorageSaveOptions
  ): Promise<StoredImageResult> {
    const assets = await optimizeImageAssets(buffer, originalName, options?.kind ?? "general");
    const prefix = `uploads/${assets.year}/${assets.month}/${assets.uniqueId}`;

    const mainKey = `${prefix}.${assets.mainExt}`;
    const avifKey = `${prefix}.avif`;
    const thumbKey = `${prefix}-thumb.webp`;

    await Promise.all([
      this.signedRequest("PUT", mainKey, assets.mainBuffer, assets.mainMime),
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
      size: assets.mainBuffer.length,
      mime: assets.mainMime,
      format: assets.mainExt,
    };
  }

  async deleteImage(publicUrl: string): Promise<void> {
    if (!publicUrl.startsWith(this.publicBaseUrl)) return;
    const key = publicUrl.slice(this.publicBaseUrl.length).replace(/^\/+/, "");
    const stem = key.replace(/\.(?:webp|png)$/, "");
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

  async saveImage(
    buffer: Buffer,
    originalName: string,
    options?: StorageSaveOptions
  ): Promise<StoredImageResult> {
    const assets = await optimizeImageAssets(buffer, originalName, options?.kind ?? "general");
    const prefix = `uploads/${assets.year}/${assets.month}/${assets.uniqueId}`;

    const [mainBlob, avifBlob, thumbBlob] = await Promise.all([
      put(`${prefix}.${assets.mainExt}`, assets.mainBuffer, {
        access: "public",
        contentType: assets.mainMime,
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
      size: assets.mainBuffer.length,
      mime: assets.mainMime,
      format: assets.mainExt,
    };
  }

  async deleteImage(publicUrl: string): Promise<void> {
    if (!publicUrl.includes("blob.vercel-storage.com")) return;
    const stem = publicUrl.replace(/\.(?:webp|png)(?:\?.*)?$/, "");
    await del([publicUrl, `${stem}.avif`, `${stem}-thumb.webp`], {
      token: this.token,
    }).catch(() => {});
  }
}

function parseCloudinaryUrlEnv(rawUrl: string | undefined) {
  if (!rawUrl?.trim()) return null;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== "cloudinary:") return null;
    const cloudName = parsed.hostname?.trim();
    const apiKey = decodeURIComponent(parsed.username || "").trim();
    const apiSecret = decodeURIComponent(parsed.password || "").trim();
    if (!cloudName || !apiKey || !apiSecret) return null;
    return { cloudName, apiKey, apiSecret };
  } catch {
    return null;
  }
}

export function getStorageProvider(): StorageProvider {
  const driver = (process.env.STORAGE_PROVIDER || process.env.STORAGE_DRIVER || "")
    .trim()
    .toLowerCase();

  const urlCreds = parseCloudinaryUrlEnv(process.env.CLOUDINARY_URL);
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim() || urlCreds?.cloudName;
  const cloudKey = process.env.CLOUDINARY_API_KEY?.trim() || urlCreds?.apiKey;
  const cloudSecret = process.env.CLOUDINARY_API_SECRET?.trim() || urlCreds?.apiSecret;

  const blobToken = process.env.BLOB_READ_WRITE_TOKEN?.trim();

  const r2Endpoint = process.env.R2_ENDPOINT?.trim();
  const r2Bucket = process.env.R2_BUCKET?.trim();
  const r2Access = process.env.R2_ACCESS_KEY_ID?.trim();
  const r2Secret = process.env.R2_SECRET_ACCESS_KEY?.trim();
  const r2BaseUrl = process.env.R2_PUBLIC_BASE_URL?.trim();

  const assertNonServerlessLocal = () => {
    if (process.env.VERCEL) {
      console.error(
        "[storage] Blocked local disk write on serverless host (VERCEL env is set; Cloudinary variables missing or STORAGE_PROVIDER=local)."
      );
      throw new StorageConfigurationError(
        "Image storage is not configured on this server. Set the Cloudinary variables."
      );
    }
    return new LocalStorageProvider();
  };

  if (driver === "local") {
    return assertNonServerlessLocal();
  }

  if (driver === "cloudinary" || (!driver && cloudName && cloudKey && cloudSecret)) {
    if (!cloudName || !cloudKey || !cloudSecret) {
      throw new StorageConfigurationError(
        "Image storage is not configured on this server. Set the Cloudinary variables."
      );
    }
    return new CloudinaryStorageProvider({
      cloudName,
      apiKey: cloudKey,
      apiSecret: cloudSecret,
      folder: process.env.CLOUDINARY_FOLDER?.trim() || "khabar-by-genz",
    });
  }

  if (driver === "blob" || (!driver && blobToken)) {
    if (!blobToken) {
      throw new StorageConfigurationError("STORAGE_PROVIDER=blob requires BLOB_READ_WRITE_TOKEN.");
    }
    return new VercelBlobStorageProvider(blobToken);
  }

  if (driver === "r2" || (!driver && r2Endpoint && r2Bucket && r2Access && r2Secret && r2BaseUrl)) {
    if (!r2Endpoint || !r2Bucket || !r2Access || !r2Secret || !r2BaseUrl) {
      throw new StorageConfigurationError(
        "STORAGE_PROVIDER=r2 requires R2_ENDPOINT, R2_BUCKET, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, and R2_PUBLIC_BASE_URL."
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

  return assertNonServerlessLocal();
}
