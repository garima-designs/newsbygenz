/**
 * Browser Web Worker for zero-dependency client-side image optimization:
 * - Honors EXIF orientation via createImageBitmap(..., { imageOrientation: "from-image" })
 * - Caps long edge (cover: 1920px, body/general: 1600px, avatar: 400px)
 * - Preserves PNG only if pixel alpha < 255; otherwise encodes WebP (~0.8 quality, target < 2 MB)
 */
const TARGET_BYTES = 2 * 1024 * 1024;

function hasTransparency(ctx, width, height) {
  try {
    const data = ctx.getImageData(0, 0, width, height).data;
    for (let i = 3; i < data.length; i += 4) {
      if (data[i] < 255) return true;
    }
    return false;
  } catch {
    return false;
  }
}

async function encodeCanvas(canvas, mime, quality) {
  return canvas.convertToBlob({ type: mime, quality });
}

self.onmessage = async (event) => {
  const { id, file, maxEdge, maybeAlpha } = event.data || {};
  try {
    if (typeof createImageBitmap !== "function" || typeof OffscreenCanvas === "undefined") {
      throw new Error("OffscreenCanvas compression unavailable.");
    }

    let bitmap;
    try {
      bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    } catch {
      bitmap = await createImageBitmap(file);
    }

    const srcW = bitmap.width;
    const srcH = bitmap.height;
    const scale = Math.min(1, maxEdge / Math.max(srcW, srcH, 1));
    let outW = Math.max(1, Math.round(srcW * scale));
    let outH = Math.max(1, Math.round(srcH * scale));

    let canvas = new OffscreenCanvas(outW, outH);
    let ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) {
      bitmap.close();
      throw new Error("2D context unavailable in worker.");
    }
    ctx.drawImage(bitmap, 0, 0, outW, outH);
    bitmap.close();

    const keepPng = Boolean(maybeAlpha && hasTransparency(ctx, outW, outH));
    let blob = null;

    if (keepPng) {
      blob = await encodeCanvas(canvas, "image/png");
      let shrinkFactor = 0.82;
      while (blob.size > TARGET_BYTES && Math.max(outW, outH) > 480) {
        outW = Math.max(1, Math.round(outW * shrinkFactor));
        outH = Math.max(1, Math.round(outH * shrinkFactor));
        const nextCanvas = new OffscreenCanvas(outW, outH);
        const nextCtx = nextCanvas.getContext("2d");
        if (!nextCtx) break;
        nextCtx.drawImage(canvas, 0, 0, outW, outH);
        canvas = nextCanvas;
        blob = await encodeCanvas(canvas, "image/png");
      }
    } else {
      const qualities = [0.82, 0.74, 0.64, 0.54];
      for (const q of qualities) {
        blob = await encodeCanvas(canvas, "image/webp", q);
        if (blob.size <= TARGET_BYTES) break;
      }
      while (blob && blob.size > TARGET_BYTES && Math.max(outW, outH) > 640) {
        outW = Math.max(1, Math.round(outW * 0.8));
        outH = Math.max(1, Math.round(outH * 0.8));
        const nextCanvas = new OffscreenCanvas(outW, outH);
        const nextCtx = nextCanvas.getContext("2d");
        if (!nextCtx) break;
        nextCtx.drawImage(canvas, 0, 0, outW, outH);
        canvas = nextCanvas;
        blob = await encodeCanvas(canvas, "image/webp", 0.72);
      }
    }

    if (!blob || blob.size === 0) {
      throw new Error("Compressed output was empty.");
    }

    self.postMessage({
      id,
      ok: true,
      blob,
      mime: keepPng ? "image/png" : "image/webp",
      width: outW,
      height: outH,
    });
  } catch (err) {
    self.postMessage({
      id,
      ok: false,
      error: err instanceof Error ? err.message : "Worker compression failed.",
    });
  }
};
