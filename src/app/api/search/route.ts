import { NextRequest, NextResponse } from "next/server";
import { resolveLocale } from "@/i18n/config";
import { articlesRepository } from "@/services/articles.repository";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get("q") ?? "";
  const locale = resolveLocale(searchParams.get("locale"));
  const rawLimit = Number(searchParams.get("limit"));
  const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(20, Math.round(rawLimit)) : 8;

  const articles = await articlesRepository.search(query, { locale, limit });
  return NextResponse.json({ articles });
}
