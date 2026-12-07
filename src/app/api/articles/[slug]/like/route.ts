import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { assertSameOrigin } from "@/server/auth/security";
import { connectToDatabase, isDatabaseConfigured } from "@/server/db/connect";
import { ArticleModel, LikeModel } from "@/server/models";

const VISITOR_COOKIE_NAME = "kbg_visitor";

function readOrCreateVisitorId(request: Request): { id: string; isNew: boolean } {
  const cookieHeader = request.headers.get("cookie") || "";
  const match = cookieHeader.match(new RegExp(`(?:^|;\\s*)${VISITOR_COOKIE_NAME}=([^;]+)`));
  if (match?.[1]) {
    return { id: decodeURIComponent(match[1]), isNew: false };
  }
  return { id: crypto.randomUUID(), isNew: true };
}

function attachVisitorCookie(response: NextResponse, visitorId: string, isNew: boolean) {
  if (isNew) {
    response.cookies.set({
      name: VISITOR_COOKIE_NAME,
      value: visitorId,
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 365 * 24 * 60 * 60,
    });
  }
  return response;
}

export async function GET(request: Request, context: { params: Promise<{ slug: string }> }) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ liked: false, likes: 0 });
  }
  await connectToDatabase();
  const { slug } = await context.params;
  const article = await ArticleModel.findOne({ slug }).select("_id likes").lean();
  if (!article) {
    return NextResponse.json({ error: "Article not found." }, { status: 404 });
  }
  const { id: visitorId } = readOrCreateVisitorId(request);
  const visitorHash = crypto.createHash("sha256").update(visitorId).digest("hex");
  const liked = Boolean(await LikeModel.exists({ articleId: article._id, visitorHash }));
  return NextResponse.json({ liked, likes: article.likes ?? 0 });
}

export async function POST(request: Request, context: { params: Promise<{ slug: string }> }) {
  try {
    assertSameOrigin(request);
    if (!isDatabaseConfigured()) {
      return NextResponse.json({ liked: true, likes: 1 });
    }
    await connectToDatabase();
    const { slug } = await context.params;
    const article = await ArticleModel.findOne({ slug, status: "published" })
      .select("_id likes")
      .lean();
    if (!article) {
      return NextResponse.json({ error: "Article not found." }, { status: 404 });
    }

    const { id: visitorId, isNew } = readOrCreateVisitorId(request);
    const visitorHash = crypto.createHash("sha256").update(visitorId).digest("hex");

    const alreadyLiked = await LikeModel.exists({ articleId: article._id, visitorHash });
    if (!alreadyLiked) {
      try {
        await LikeModel.create({
          articleId: article._id,
          visitorHash,
          createdAt: new Date(),
        });
        await ArticleModel.updateOne({ _id: article._id }, { $inc: { likes: 1 } });
      } catch {
        // Unique pair prevents concurrent duplicate likes for the same visitor
      }
    }

    const updated = await ArticleModel.findById(article._id).select("likes").lean();
    return attachVisitorCookie(
      NextResponse.json({ liked: true, likes: updated?.likes ?? article.likes ?? 0 }),
      visitorId,
      isNew
    );
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Like failed." },
      { status: 400 }
    );
  }
}

export async function DELETE(request: Request, context: { params: Promise<{ slug: string }> }) {
  try {
    assertSameOrigin(request);
    if (!isDatabaseConfigured()) {
      return NextResponse.json({ liked: false, likes: 0 });
    }
    await connectToDatabase();
    const { slug } = await context.params;
    const article = await ArticleModel.findOne({ slug, status: "published" })
      .select("_id likes")
      .lean();
    if (!article) {
      return NextResponse.json({ error: "Article not found." }, { status: 404 });
    }

    const { id: visitorId, isNew } = readOrCreateVisitorId(request);
    const visitorHash = crypto.createHash("sha256").update(visitorId).digest("hex");

    const del = await LikeModel.deleteOne({ articleId: article._id, visitorHash });
    if (del.deletedCount > 0) {
      await ArticleModel.updateOne(
        { _id: article._id, likes: { $gt: 0 } },
        { $inc: { likes: -1 } }
      );
    }

    const updated = await ArticleModel.findById(article._id).select("likes").lean();
    return attachVisitorCookie(
      NextResponse.json({ liked: false, likes: updated?.likes ?? 0 }),
      visitorId,
      isNew
    );
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unlike failed." },
      { status: 400 }
    );
  }
}
