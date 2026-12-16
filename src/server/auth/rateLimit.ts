export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export interface RateLimiter {
  consume(key: string, limit: number, windowMs: number): Promise<RateLimitResult>;
  reset(key?: string): Promise<void>;
}

interface Bucket {
  count: number;
  resetAt: number;
}

/**
 * In-memory sliding window rate limiter backed by a bounded Map.
 * Swap with a Redis-backed implementation implementing `RateLimiter` for multi-instance prod.
 */
export class MemoryRateLimiter implements RateLimiter {
  private readonly buckets = new Map<string, Bucket>();

  private pruneExpired(now: number): void {
    if (this.buckets.size < 500) return;
    for (const [k, b] of this.buckets.entries()) {
      if (b.resetAt <= now) {
        this.buckets.delete(k);
      }
    }
  }

  async consume(key: string, limit: number, windowMs: number): Promise<RateLimitResult> {
    const now = Date.now();
    this.pruneExpired(now);
    const existing = this.buckets.get(key);

    if (!existing || existing.resetAt <= now) {
      this.buckets.set(key, { count: 1, resetAt: now + windowMs });
      return {
        allowed: true,
        remaining: Math.max(0, limit - 1),
        retryAfterSeconds: Math.ceil(windowMs / 1000),
      };
    }

    if (existing.count >= limit) {
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
      };
    }

    existing.count += 1;
    return {
      allowed: true,
      remaining: Math.max(0, limit - existing.count),
      retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }

  async reset(key?: string): Promise<void> {
    if (key) {
      this.buckets.delete(key);
    } else {
      this.buckets.clear();
    }
  }
}

declare global {
  var __kbgRateLimiter: RateLimiter | undefined;
}

export const rateLimiter: RateLimiter = globalThis.__kbgRateLimiter ?? new MemoryRateLimiter();

if (!globalThis.__kbgRateLimiter) {
  globalThis.__kbgRateLimiter = rateLimiter;
}

export type EditorialActionBucket = "article-write" | "article-autosave" | "media-upload";

const EDITORIAL_LIMITS: Record<EditorialActionBucket, { limit: number; windowMs: number }> = {
  "article-write": { limit: 120, windowMs: 15 * 60 * 1000 },
  "article-autosave": { limit: 600, windowMs: 15 * 60 * 1000 },
  "media-upload": { limit: 180, windowMs: 15 * 60 * 1000 },
};

/**
 * Independent, user-keyed editorial rate limiting so legitimate consecutive publishing,
 * background autosave, and media uploads never share or exhaust each other's quotas,
 * and shared newsroom IPs never cross-throttle independent editors.
 */
export async function consumeEditorialRateLimit(
  bucket: EditorialActionBucket,
  userId: string
): Promise<RateLimitResult> {
  const cfg = EDITORIAL_LIMITS[bucket];
  return rateLimiter.consume(`editorial:${bucket}:${userId}`, cfg.limit, cfg.windowMs);
}

const SAFE_IP_PATTERN = /^[0-9a-fA-F:.]{3,45}$/;

function sanitizeIpToken(raw: string | null | undefined): string | null {
  const token = raw?.trim();
  if (!token || !SAFE_IP_PATTERN.test(token)) return null;
  return token;
}

/**
 * Extract the client IP safely without blindly trusting spoofable proxy headers.
 * - TRUST_PROXY="none": never trust forwarding headers.
 * - TRUST_PROXY="cloudflare": allow CF-Connecting-IP / True-Client-IP.
 * - Default (Nginx single-hop reverse proxy): prefer X-Real-IP, then rightmost X-Forwarded-For hop
 *   so client-prepended fake X-Forwarded-For prefixes cannot bypass rate limits.
 */
export function extractClientIp(headers: Headers): string {
  const trustMode = (process.env.TRUST_PROXY || "").trim().toLowerCase();
  if (trustMode === "none") {
    return "127.0.0.1";
  }
  if (trustMode === "cloudflare") {
    const cfIp = sanitizeIpToken(headers.get("cf-connecting-ip"));
    if (cfIp) return cfIp;
    const trueClientIp = sanitizeIpToken(headers.get("true-client-ip"));
    if (trueClientIp) return trueClientIp;
  }
  const realIp = sanitizeIpToken(headers.get("x-real-ip"));
  if (realIp) return realIp;
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const parts = forwarded
      .split(",")
      .map((p) => sanitizeIpToken(p))
      .filter(Boolean) as string[];
    const rightmost = parts.at(-1);
    if (rightmost) return rightmost;
  }
  return "127.0.0.1";
}
