import type { MetadataRoute } from "next";
import { SITE_CONFIG } from "@/lib/site.config";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/_next/static/", "/_next/image/", "/brand/", "/uploads/"],
        disallow: ["/admin", "/admin/", "/api/", "/saved", "/search", "/style-guide"],
      },
    ],
    sitemap: [`${SITE_CONFIG.url}/sitemap.xml`, `${SITE_CONFIG.url}/sitemaps/news.xml`],
    host: SITE_CONFIG.url,
  };
}
