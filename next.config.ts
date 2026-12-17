import type { NextConfig } from "next";
import { CSP_FRAME_SRC_DOMAINS } from "./src/lib/embeds";

const frameSrcDirective = `frame-src ${CSP_FRAME_SRC_DOMAINS.join(" ")};`;

const nextConfig: NextConfig = {
  devIndicators: false,
  cacheComponents: true,
  partialPrefetching: true,
  htmlLimitedBots: /.*/,
  experimental: {
    serverActions: {
      bodySizeLimit: "10mb",
    },
  },
  images: {
    dangerouslyAllowSVG: true,
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
    localPatterns: [
      { pathname: "/brand/**", search: "?v=3" },
      { pathname: "/brand/**", search: "" },
      { pathname: "/about/**", search: "" },
      { pathname: "/uploads/**", search: "" },
      { pathname: "/images/**", search: "" },
    ],
    remotePatterns: [
      { protocol: "https", hostname: "**.public.blob.vercel-storage.com" },
      { protocol: "https", hostname: "**.blob.vercel-storage.com" },
      { protocol: "https", hostname: "res.cloudinary.com" },
      { protocol: "https", hostname: "**.r2.dev" },
      { protocol: "https", hostname: "i.ytimg.com" },
      { protocol: "https", hostname: "img.youtube.com" },
    ],
  },
  async redirects() {
    return [
      {
        source: "/staff",
        destination: "/our-team",
        permanent: true,
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          {
            key: "X-Frame-Options",
            value: "SAMEORIGIN",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "Content-Security-Policy",
            value: [
              "default-src 'self'",
              "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://platform.twitter.com https://www.instagram.com https://www.threads.net https://connect.facebook.net https://www.tiktok.com https://embed.reddit.com",
              "style-src 'self' 'unsafe-inline'",
              "img-src 'self' data: blob: https://res.cloudinary.com https:",
              "font-src 'self' data: https:",
              "media-src 'self' blob: https:",
              "connect-src 'self' https://res.cloudinary.com https:",
              frameSrcDirective,
              "object-src 'none'",
              "base-uri 'self'",
            ].join("; "),
          },
        ],
      },
    ];
  },
  webpack: (config) => {
    for (const rule of config.module.rules) {
      if (rule && typeof rule === "object" && "oneOf" in rule && Array.isArray(rule.oneOf)) {
        for (const one of rule.oneOf) {
          if (
            one &&
            typeof one === "object" &&
            Array.isArray(one.use) &&
            one.test instanceof RegExp &&
            one.test.test("globals.css") &&
            !one.test.test("a.module.css")
          ) {
            one.use.push(require.resolve("@tailwindcss/turbopack"));
          }
        }
      }
    }
    return config;
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
