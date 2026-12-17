import { NextResponse } from "next/server";
import { buildSitemapIndexXml, SITEMAP_XML_HEADERS } from "@/server/services/sitemaps.service";

export async function GET() {
  const xml = await buildSitemapIndexXml();
  return new NextResponse(xml, { status: 200, headers: SITEMAP_XML_HEADERS });
}
