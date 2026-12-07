import { NextResponse } from "next/server";
import { invalidateContentTags } from "@/server/services/revalidate";

export async function POST(request: Request) {
  const secret = process.env.REVALIDATION_SECRET?.trim();
  if (!secret) {
    return NextResponse.json({ error: "REVALIDATION_SECRET is not configured." }, { status: 500 });
  }
  const headerSecret =
    request.headers.get("x-revalidation-secret")?.trim() ||
    request.headers
      .get("authorization")
      ?.replace(/^Bearer\s+/i, "")
      .trim();

  if (headerSecret !== secret) {
    return NextResponse.json({ error: "Invalid revalidation secret." }, { status: 401 });
  }

  const body = (await request.json().catch(() => ({}))) as {
    slug?: string;
    category?: string;
    tags?: string[];
  };
  invalidateContentTags({
    slug: body.slug,
    category: body.category,
    tags: body.tags,
  });

  return NextResponse.json({ revalidated: true });
}
