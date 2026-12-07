import { NextResponse } from "next/server";
import { extractClientIp, rateLimiter } from "@/server/auth/rateLimit";
import { publishDueScheduledArticles } from "@/server/repositories/mongoArticles.repository";
import { articlesRepository } from "@/services/articles.repository";

export async function GET(request: Request, context: { params: Promise<{ slug: string }> }) {
  const ip = extractClientIp(request.headers);
  const rate = await rateLimiter.consume(`pub-article:${ip}`, 120, 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json({ error: "Rate limit exceeded." }, { status: 429 });
  }

  await publishDueScheduledArticles().catch(() => 0);

  const { slug } = await context.params;
  const article = await articlesRepository.getBySlug(slug);
  if (!article) {
    return NextResponse.json({ error: "Article not found." }, { status: 404 });
  }

  return NextResponse.json({ article });
}
