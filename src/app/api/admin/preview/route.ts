import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { authErrorResponse, requireRole } from "@/server/auth/guards";
import { assertSameOrigin, sanitizeArticleHtml } from "@/server/auth/security";
import { connectToDatabase } from "@/server/db/connect";
import { PreviewDraftModel, UserModel } from "@/server/models";
import { computeReadTimeMinutes } from "@/lib/editorial";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const actor = await requireRole(["super_admin", "editor", "author"], request);
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid preview payload." }, { status: 400 });
    }

    await connectToDatabase();

    const authorId = typeof body.authorId === "string" && body.authorId ? body.authorId : actor.id;
    const authorDoc = await UserModel.findById(authorId)
      .select("name slug avatar authorTitle bio")
      .lean();

    const safeEnBody = sanitizeArticleHtml(typeof body.body === "string" ? body.body : "<p></p>");
    const safeHiBody = sanitizeArticleHtml(typeof body.bodyHi === "string" ? body.bodyHi : "");
    const rawTranslationsHi =
      body.translationsHi && typeof body.translationsHi === "object"
        ? (body.translationsHi as Record<string, unknown>)
        : {};

    const heroRaw =
      body.heroImage && typeof body.heroImage === "object"
        ? (body.heroImage as Record<string, unknown>)
        : {};
    const focalRaw =
      heroRaw.focalPoint && typeof heroRaw.focalPoint === "object"
        ? (heroRaw.focalPoint as Record<string, unknown>)
        : {};

    const title = typeof body.title === "string" ? body.title.trim() : "";
    const excerpt = typeof body.excerpt === "string" ? body.excerpt.trim() : "";
    const titleHi = typeof body.titleHi === "string" ? body.titleHi.trim() : "";
    const excerptHi = typeof body.excerptHi === "string" ? body.excerptHi.trim() : "";

    const manualReadTime =
      typeof body.readTimeMinutes === "number" && body.readTimeMinutes > 0
        ? body.readTimeMinutes
        : undefined;

    const previewArticle = {
      id: typeof body.id === "string" && body.id ? body.id : "preview-draft",
      slug: typeof body.slug === "string" && body.slug.trim() ? body.slug.trim() : "draft-preview",
      title,
      titleHi: titleHi || undefined,
      titleHighlight: typeof body.titleHighlight === "string" ? body.titleHighlight : "",
      titleHighlightHi:
        typeof rawTranslationsHi.heroHighlight === "string"
          ? rawTranslationsHi.heroHighlight
          : undefined,
      excerpt,
      excerptHi: excerptHi || undefined,
      body: [safeEnBody],
      bodyHtml: safeEnBody,
      bodyHi: safeHiBody || undefined,
      keyPoints: Array.isArray(body.keyPoints)
        ? body.keyPoints.filter((k): k is string => typeof k === "string" && k.trim().length > 0)
        : [],
      pullQuote: typeof body.pullQuote === "string" ? body.pullQuote : "",
      pullQuoteHi: typeof body.pullQuoteHi === "string" ? body.pullQuoteHi : "",
      language: body.language === "hi" ? "hi" : "en",
      displayMode: body.displayMode === "stacked" ? "stacked" : "toggle",
      translations: {
        hi: {
          title: titleHi,
          standfirst: excerptHi,
          body: safeHiBody,
          heroHighlight:
            typeof rawTranslationsHi.heroHighlight === "string"
              ? rawTranslationsHi.heroHighlight
              : "",
          keyPoints: Array.isArray(rawTranslationsHi.keyPoints)
            ? rawTranslationsHi.keyPoints.filter(
                (k): k is string => typeof k === "string" && k.trim().length > 0
              )
            : [],
          pullQuote: typeof body.pullQuoteHi === "string" ? body.pullQuoteHi : "",
          coverAlt:
            typeof rawTranslationsHi.coverAlt === "string" ? rawTranslationsHi.coverAlt : "",
          coverCaption:
            typeof rawTranslationsHi.coverCaption === "string"
              ? rawTranslationsHi.coverCaption
              : "",
          seoTitle:
            typeof rawTranslationsHi.seoTitle === "string" ? rawTranslationsHi.seoTitle : "",
          seoDescription:
            typeof rawTranslationsHi.seoDescription === "string"
              ? rawTranslationsHi.seoDescription
              : "",
          readTimeMinutes: computeReadTimeMinutes(safeHiBody, "hi"),
        },
      },
      category: typeof body.category === "string" && body.category ? body.category : "politiq",
      tag: typeof body.tag === "string" ? body.tag : "",
      tags: Array.isArray(body.tags)
        ? body.tags.filter((t): t is string => typeof t === "string" && t.trim().length > 0)
        : [],
      author: {
        id: authorDoc?._id.toString() || actor.id,
        slug: authorDoc?.slug || actor.slug,
        name: authorDoc?.name || actor.name,
        avatar: authorDoc?.avatar || actor.avatar || "",
        title: authorDoc?.authorTitle || "Correspondent",
        bio: authorDoc?.bio || "",
      },
      readTimeMinutes: manualReadTime ?? computeReadTimeMinutes(safeEnBody || safeHiBody, "en"),
      publishedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      heroImage: {
        src: typeof heroRaw.src === "string" ? heroRaw.src : "",
        alt: typeof heroRaw.alt === "string" ? heroRaw.alt : title || "Cover image",
        caption: typeof heroRaw.caption === "string" ? heroRaw.caption : "",
        credit: typeof heroRaw.credit === "string" ? heroRaw.credit : "Khabar By GenZ Desk",
        focalPoint: {
          x: typeof focalRaw.x === "number" ? focalRaw.x : 50,
          y: typeof focalRaw.y === "number" ? focalRaw.y : 45,
        },
      },
      thumbnail: {
        src: typeof heroRaw.src === "string" ? heroRaw.src : "",
        alt: typeof heroRaw.alt === "string" ? heroRaw.alt : title || "Cover image",
      },
      status: typeof body.status === "string" ? body.status : "draft",
      isFeatured: Boolean(body.isFeatured),
      featuredOrder: typeof body.featuredOrder === "number" ? body.featuredOrder : 0,
      views: 0,
      likes: 0,
      shares: 0,
    };

    const token = crypto.randomBytes(18).toString("base64url");
    const expiresAt = new Date(Date.now() + 2 * 60 * 60 * 1000);

    await PreviewDraftModel.create({
      token,
      createdBy: actor.id,
      payloadJson: JSON.stringify(previewArticle),
      expiresAt,
    });

    return NextResponse.json({
      token,
      previewUrl: `/admin/preview?token=${token}`,
    });
  } catch (error) {
    return authErrorResponse(error);
  }
}
