import { NextResponse } from "next/server";
import { buildCategoriesSitemapXml, SITEMAP_XML_HEADERS } from "@/server/services/sitemaps.service";

export async function GET() {
  const xml = await buildCategoriesSitemapXml();
  return new NextResponse(xml, { status: 200, headers: SITEMAP_XML_HEADERS });
}
