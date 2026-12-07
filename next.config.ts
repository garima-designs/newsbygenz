import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    dangerouslyAllowSVG: true,
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
    localPatterns: [
      { pathname: "/brand/**", search: "?v=3" },
      { pathname: "/brand/**", search: "" },
      { pathname: "/mock/**", search: "" },
      { pathname: "/about/**", search: "" },
      { pathname: "/uploads/**", search: "" },
    ],
    remotePatterns: [
      { protocol: "https", hostname: "res.cloudinary.com" },
      { protocol: "https", hostname: "**.r2.dev" },
    ],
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
