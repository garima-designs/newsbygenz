import { NextResponse, type NextRequest } from "next/server";
import { LOCALE_COOKIE_NAME, resolveLocale } from "@/i18n/config";
import { LEGACY_CATEGORY_REDIRECTS } from "@/lib/categories.config";
import { CSP_FRAME_SRC_DOMAINS } from "@/lib/embeds";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/server/auth/session";

const frameSrcDirective = `frame-src ${CSP_FRAME_SRC_DOMAINS.join(" ")};`;
const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

function applySecurityHeaders(response: NextResponse, pathname: string): NextResponse {
  response.headers.set("X-Frame-Options", "SAMEORIGIN");
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=(self)");
  if (pathname.startsWith("/admin/preview")) {
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
  }
  response.headers.set(
    "Content-Security-Policy",
    [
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
    ].join("; ")
  );
  return response;
}

export async function proxy(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;

  // Canonical host enforcement: consolidate www and legacy .in aliases onto primary .com via 301
  const rawHost = (request.headers.get("host") || "").split(":")[0]?.trim().toLowerCase();
  if (
    rawHost === "www.khabarbygenz.com" ||
    rawHost === "khabarbygenz.in" ||
    rawHost === "www.khabarbygenz.in"
  ) {
    const canonicalDest = new URL(pathname + request.nextUrl.search, "https://khabarbygenz.com");
    return applySecurityHeaders(NextResponse.redirect(canonicalDest, 301), pathname);
  }

  // HTTP 301 permanent redirects for legacy category slugs and category-embedded article paths
  const segments = pathname.split("/").filter(Boolean);
  if (segments[0] === "category" && segments.length === 2) {
    const target = LEGACY_CATEGORY_REDIRECTS[segments[1]!.toLowerCase()];
    if (target) {
      const dest = request.nextUrl.clone();
      dest.pathname = `/category/${target}`;
      return applySecurityHeaders(NextResponse.redirect(dest, 301), pathname);
    }
  } else if (segments[0] === "category" && segments.length === 3) {
    const dest = request.nextUrl.clone();
    dest.pathname = `/article/${segments[2]}`;
    return applySecurityHeaders(NextResponse.redirect(dest, 301), pathname);
  } else if (segments.length === 1) {
    const target = LEGACY_CATEGORY_REDIRECTS[segments[0]!.toLowerCase()];
    if (target) {
      const dest = request.nextUrl.clone();
      dest.pathname = `/${target}`;
      return applySecurityHeaders(NextResponse.redirect(dest, 301), pathname);
    }
  } else if (segments.length === 2) {
    const legacyTarget = LEGACY_CATEGORY_REDIRECTS[segments[0]!.toLowerCase()];
    if (legacyTarget) {
      const dest = request.nextUrl.clone();
      dest.pathname = `/article/${segments[1]}`;
      return applySecurityHeaders(NextResponse.redirect(dest, 301), pathname);
    }
  }

  const rawQueryLang = searchParams.get("lang");
  const explicitQueryLocale =
    rawQueryLang === "hi" || rawQueryLang === "en" ? resolveLocale(rawQueryLang) : null;

  const requestHeaders = new Headers(request.headers);
  if (explicitQueryLocale) {
    requestHeaders.set("x-kbg-locale", explicitQueryLocale);
  }

  // Protect `/admin/**` optimistically in proxy (full DB + role enforcement runs inside Server Components and Route Handlers)
  if (pathname.startsWith("/admin") && pathname !== "/admin/login") {
    const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
    const claims = token ? await verifySessionToken(token) : null;
    if (!claims) {
      const loginUrl = new URL("/admin/login", request.url);
      loginUrl.searchParams.set("next", pathname);
      return applySecurityHeaders(NextResponse.redirect(loginUrl), pathname);
    }
  }

  const response = NextResponse.next({
    request: { headers: requestHeaders },
  });

  if (explicitQueryLocale) {
    response.cookies.set(LOCALE_COOKIE_NAME, explicitQueryLocale, {
      path: "/",
      maxAge: ONE_YEAR_SECONDS,
      sameSite: "lax",
    });
  }

  return applySecurityHeaders(response, pathname);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.png|apple-icon.png).*)"],
};
