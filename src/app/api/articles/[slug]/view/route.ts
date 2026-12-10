import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { rateLimiter } from "@/server/auth/rateLimit";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/server/auth/session";
import { connectToDatabase, isDatabaseConfigured } from "@/server/db/connect";
import { ArticleModel, ViewLogModel } from "@/server/models";

const VISITOR_COOKIE_NAME = "kbg_visitor";
const BOT_REGEX =
  /(bot\b|crawler|spider|slurp|googlebot|bingbot|yandexbot|baiduspider|duckduckbot|applebot|facebookexternalhit|twitterbot|slackbot|linkedinbot|whatsapp|discordbot|telegrambot|pinterest|bytespider|gptbot|claudebot|ccbot|ahrefsbot|semrushbot|mj12bot|dotbot|petalbot|headlesschrome|phantomjs|lighthouse|pagespeed|curl\/|wget\/|python-requests|axios\/|node-fetch|postmanruntime)/i;

function extractClientIp(request: Request): string {
  const fwd = request.headers.get("x-forwarded-for");
  if (fwd) {
    const first = fwd.split(",")[0]?.trim();
    if (first) return first;
  }
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

function isPrefetchRequest(request: Request): boolean {
  const purpose = (request.headers.get("purpose") || "").toLowerCase();
  const secPurpose = (request.headers.get("sec-purpose") || "").toLowerCase();
  return (
    purpose.includes("prefetch") ||
    secPurpose.includes("prefetch") ||
    secPurpose.includes("prerender") ||
    request.headers.has("x-middleware-prefetch") ||
    request.headers.has("next-router-prefetch") ||
    request.headers.get("x-kbg-preview") === "1"
  );
}

export async function POST(request: Request, context: { params: Promise<{ slug: string }> }) {
  const ua = request.headers.get("user-agent") || "";
  if (BOT_REGEX.test(ua)) {
    return NextResponse.json({ counted: false, reason: "bot" });
  }

  if (isPrefetchRequest(request)) {
    return NextResponse.json({ counted: false, reason: "prefetch" });
  }

  const cookieHeader = request.headers.get("cookie") || "";
  const sessionMatch = cookieHeader.match(new RegExp(`(?:^|;\\s*)${SESSION_COOKIE_NAME}=([^;]+)`));
  if (sessionMatch) {
    const claims = await verifySessionToken(decodeURIComponent(sessionMatch[1])).catch(() => null);
    if (claims) {
      return NextResponse.json({ counted: false, reason: "staff" });
    }
  }

  const ip = extractClientIp(request);
  const { slug } = await context.params;
  const rl = await rateLimiter.consume(`view:${ip}:${slug}`, 60, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many view requests." }, { status: 429 });
  }

  if (!isDatabaseConfigured()) {
    return NextResponse.json({ counted: false, views: 0 });
  }

  try {
    await connectToDatabase();
    const article = await ArticleModel.findOne({
      slug,
      status: "published",
      publishedAt: { $lte: new Date() },
    })
      .select("_id views")
      .lean();
    if (!article) {
      return NextResponse.json({ error: "Article not found." }, { status: 404 });
    }

    const match = cookieHeader.match(new RegExp(`(?:^|;\\s*)${VISITOR_COOKIE_NAME}=([^;]+)`));
    const cookieToken = match ? decodeURIComponent(match[1]) : "";
    const fpHash = crypto.createHash("sha256").update(`fp:${ip}|${ua}`).digest("hex");
    const cookieHash = cookieToken
      ? crypto.createHash("sha256").update(`cookie:${cookieToken}`).digest("hex")
      : "";

    const primaryHash = cookieHash || fpHash;
    let newCookieValue: string | null = null;
    let counted = false;

    const alreadyViewed = await ViewLogModel.exists({
      articleId: article._id,
      visitorHash: primaryHash,
    });
    if (!alreadyViewed) {
      try {
        await ViewLogModel.create({
          articleId: article._id,
          visitorHash: primaryHash,
          createdAt: new Date(),
        });
        if (!cookieToken) {
          newCookieValue = crypto.randomUUID();
          const issuedCookieHash = crypto
            .createHash("sha256")
            .update(`cookie:${newCookieValue}`)
            .digest("hex");
          await ViewLogModel.create({
            articleId: article._id,
            visitorHash: issuedCookieHash,
            createdAt: new Date(),
          }).catch(() => {});
        }
        await ArticleModel.updateOne({ _id: article._id }, { $inc: { views: 1 } });
        counted = true;
      } catch {
        // Concurrent request duplicate key -> intentionally do not double-count within 30m TTL
      }
    }

    const updated = await ArticleModel.findById(article._id).select("views").lean();
    const response = NextResponse.json({ counted, views: updated?.views ?? article.views ?? 0 });
    if (newCookieValue) {
      response.cookies.set({
        name: VISITOR_COOKIE_NAME,
        value: newCookieValue,
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 365 * 24 * 60 * 60,
      });
    }
    return response;
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to track view." },
      { status: 500 }
    );
  }
}
