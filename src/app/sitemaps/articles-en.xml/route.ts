import { NextResponse } from "next/server";
import { buildArticlesSitemapXml, SITEMAP_XML_HEADERS } from "@/server/services/sitemaps.service";

export async function GET() {
  const xml = await buildArticlesSitemapXml("en");
  return new NextResponse(xml, { status: 200, headers: SITEMAP_XML_HEADERS });
}
