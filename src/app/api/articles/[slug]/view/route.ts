import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { isDatabaseConfigured, connectToDatabase } from "@/server/db/connect";
import { ArticleModel, ViewLogModel } from "@/server/models";

const VISITOR_COOKIE_NAME = "kbg_visitor";
const BOT_REGEX =
  /(googlebot|bingbot|yandexbot|baiduspider|facebookexternalhit|twitterbot|slackbot|linkedinbot|whatsapp|discordbot)/i;

export async function POST(request: Request, context: { params: Promise<{ slug: string }> }) {
  const ua = request.headers.get("user-agent") || "";
  if (BOT_REGEX.test(ua)) {
    return NextResponse.json({ counted: false, reason: "bot" });
  }

  if (!isDatabaseConfigured()) {
    return NextResponse.json({ counted: false, views: 0 });
  }

  try {
    await connectToDatabase();
    const { slug } = await context.params;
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

    const cookieHeader = request.headers.get("cookie") || "";
    const match = cookieHeader.match(new RegExp(`(?:^|;\\s*)${VISITOR_COOKIE_NAME}=([^;]+)`));
    const rawVisitor = match ? decodeURIComponent(match[1]) : crypto.randomUUID();
    const visitorHash = crypto.createHash("sha256").update(rawVisitor).digest("hex");

    let counted = false;
    const alreadyViewed = await ViewLogModel.exists({
      articleId: article._id,
      visitorHash,
    });
    if (!alreadyViewed) {
      try {
        await ViewLogModel.create({
          articleId: article._id,
          visitorHash,
          createdAt: new Date(),
        });
        await ArticleModel.updateOne({ _id: article._id }, { $inc: { views: 1 } });
        counted = true;
      } catch {
        // Concurrent request duplicate key -> intentionally do not double-count
      }
    }

    const updated = await ArticleModel.findById(article._id).select("views").lean();
    const response = NextResponse.json({ counted, views: updated?.views ?? article.views ?? 0 });
    if (!match) {
      response.cookies.set({
        name: VISITOR_COOKIE_NAME,
        value: rawVisitor,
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
