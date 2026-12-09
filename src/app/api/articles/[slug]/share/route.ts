import { NextResponse } from "next/server";
import { assertSameOrigin } from "@/server/auth/security";
import { connectToDatabase, isDatabaseConfigured } from "@/server/db/connect";
import { ArticleModel } from "@/server/models";

export async function POST(request: Request, context: { params: Promise<{ slug: string }> }) {
  try {
    assertSameOrigin(request);
    if (!isDatabaseConfigured()) {
      return NextResponse.json({ ok: true, shares: 1 });
    }
    await connectToDatabase();
    const { slug } = await context.params;
    const doc = await ArticleModel.findOneAndUpdate(
      { slug, status: "published", publishedAt: { $lte: new Date() } },
      { $inc: { shares: 1 } },
      { new: true }
    )
      .select("shares")
      .lean();
    if (!doc) {
      return NextResponse.json({ error: "Article not found." }, { status: 404 });
    }
    return NextResponse.json({ ok: true, shares: doc.shares ?? 0 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to track share." },
      { status: 400 }
    );
  }
}
