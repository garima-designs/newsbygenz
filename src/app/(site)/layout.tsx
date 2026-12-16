import Link from "next/link";
import Script from "next/script";
import { Suspense, type ReactNode } from "react";
import { BackToTopButton } from "@/components/layout/BackToTopButton";
import { CategoryNav } from "@/components/layout/CategoryNav";
import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import { LanguageNoticeBanner } from "@/components/layout/LanguageNoticeBanner";
import { LocaleMain } from "@/components/layout/LocaleMain";
import { RouteTransitionController } from "@/components/providers/RouteTransitionController";
import { SiteSettingsProvider } from "@/components/providers/SiteSettingsContext";
import { Container } from "@/components/ui/Container";
import { WeatherProvider } from "@/features/weather/WeatherContext";
import { LocaleProvider } from "@/i18n/context";
import { getMessages } from "@/i18n/messages";
import { getRequestLocale } from "@/i18n/server";
import { getCachedActiveCategories, getCachedSiteSettings } from "@/services/cachedContent";

function HeaderSkeleton() {
  return (
    <>
      <header className="sticky top-0 z-[var(--z-header)] h-[var(--header-mobile-row-height)] border-b border-border/40 bg-surface-glass backdrop-blur-glass md:h-[var(--header-row-height)]">
        <Container className="h-full">
          <div className="grid h-full grid-cols-[1fr_auto_1fr] items-center gap-[var(--space-2)] md:hidden">
            <div className="flex items-center">
              <span className="skeleton-shimmer h-11 w-11 rounded-[14px] bg-surface-muted" />
            </div>
            <span className="skeleton-shimmer h-8 w-28 rounded-md bg-surface-muted" />
            <div className="flex items-center justify-end gap-[var(--space-2)]">
              <span className="skeleton-shimmer h-11 w-11 rounded-[var(--radius-control)] bg-surface-muted" />
              <span className="skeleton-shimmer h-11 w-11 rounded-[var(--radius-control)] bg-surface-muted" />
            </div>
          </div>

          <div className="hidden h-full md:grid md:grid-cols-[1fr_auto_1fr] md:items-center md:gap-[var(--space-4)]">
            <div className="flex items-center gap-[var(--space-3)]">
              <span className="skeleton-shimmer h-11 w-11 rounded-[14px] bg-surface-muted" />
              <span className="skeleton-shimmer h-4 w-40 rounded-pill bg-surface-muted" />
            </div>
            <span className="skeleton-shimmer h-12 w-44 rounded-md bg-surface-muted" />
            <div className="flex items-center justify-end gap-[var(--space-3)]">
              <span className="skeleton-shimmer h-11 w-11 rounded-[var(--radius-control)] bg-surface-muted xl:w-40" />
              <span className="skeleton-shimmer h-11 w-28 rounded-[var(--radius-control)] bg-surface-muted" />
              <span className="skeleton-shimmer h-11 w-28 rounded-pill bg-surface-muted" />
            </div>
          </div>
        </Container>
      </header>

      <Container
        aria-hidden="true"
        className="relative z-[var(--z-nav)] mt-[var(--space-2)] mb-[var(--space-3)] hidden lg:block"
      >
        <div className="skeleton-shimmer h-14 w-full rounded-pill border border-border bg-[var(--site-nav-glass)]" />
      </Container>
    </>
  );
}

function SiteChromeFallback() {
  return (
    <div className="site-public-shell flex min-h-screen flex-1 flex-col bg-bg text-text">
      <HeaderSkeleton />
      <main id="main" className="flex-1 overflow-x-clip">
        <div className="min-h-[560px] bg-bg" />
      </main>
    </div>
  );
}

async function SiteChrome({ children }: { children: ReactNode }) {
  const [siteSettings, activeCategories] = await Promise.all([
    getCachedSiteSettings(),
    getCachedActiveCategories(),
  ]);
  const navCategories = activeCategories.filter((c) => c.showInNav !== false);
  const locale = await getRequestLocale("en");
  const messages = getMessages(locale);

  const safeGaId = /^G-[A-Z0-9]{6,20}$/i.test(siteSettings.analyticsId?.trim() || "")
    ? siteSettings.analyticsId.trim()
    : null;

  return (
    <SiteSettingsProvider
      settings={siteSettings}
      navCategories={navCategories}
      activeCategories={activeCategories}
    >
      <LocaleProvider initialLocale={locale}>
        <div className="site-public-shell flex min-h-screen flex-1 flex-col bg-bg text-text">
          {siteSettings.faviconUrl?.trim() && (
            <link rel="icon" href={siteSettings.faviconUrl.trim()} />
          )}
          {safeGaId && (
            <>
              <Script
                src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(safeGaId)}`}
                strategy="afterInteractive"
              />
              <Script id="kbg-ga-init" strategy="afterInteractive">
                {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${safeGaId}');`}
              </Script>
            </>
          )}

          <a
            href="#main"
            className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-pill focus:bg-brand-blue focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-on-brand focus:shadow-glass"
          >
            {messages.header.skipToContent}
          </a>

          {siteSettings.announcementBanner.enabled &&
            siteSettings.announcementBanner.text.trim() && (
              <div className="bg-brand-blue px-4 py-2 text-center text-xs font-semibold text-on-brand">
                {siteSettings.announcementBanner.href?.trim() ? (
                  <Link
                    href={siteSettings.announcementBanner.href.trim()}
                    className="underline-offset-4 hover:underline"
                  >
                    {siteSettings.announcementBanner.text.trim()}
                  </Link>
                ) : (
                  <span>{siteSettings.announcementBanner.text.trim()}</span>
                )}
              </div>
            )}

          {siteSettings.maintenanceMode ? (
            <main
              id="main"
              className="flex flex-1 flex-col items-center justify-center bg-bg px-6 py-24 text-center"
            >
              <div className="max-w-lg space-y-4 rounded-card border border-border bg-surface p-8 shadow-card">
                <span className="inline-flex rounded-pill bg-brand-red/15 px-3 py-1 text-xs font-bold text-brand-red uppercase">
                  {locale === "hi" ? "रखरखाव मोड" : "Maintenance Mode"}
                </span>
                <h1 className="font-display text-3xl text-text">
                  {locale === "hi"
                    ? `${siteSettings.siteName} जल्द ही वापस आएगा`
                    : `${siteSettings.siteName} will be right back`}
                </h1>
                <p className="text-sm leading-relaxed text-muted">
                  {locale === "hi"
                    ? "हम न्यूज़रूम सिस्टम का त्वरित अपडेट कर रहे हैं। कृपया कुछ समय बाद पुनः प्रयास करें।"
                    : "We're performing a quick scheduled newsroom update. Please check back shortly."}
                </p>
                <Link
                  href="/admin"
                  className="inline-flex rounded-pill border border-border bg-bg px-4 py-2 text-xs font-semibold text-muted hover:text-brand-blue"
                >
                  {locale === "hi" ? "संपादकीय लॉगिन →" : "Newsroom Login →"}
                </Link>
              </div>
            </main>
          ) : (
            <>
              <Header />
              <CategoryNav />
              <LanguageNoticeBanner />
              <RouteTransitionController />
              <LocaleMain>{children}</LocaleMain>
              <Footer locale={locale} siteSettings={siteSettings} navCategories={navCategories} />
              <BackToTopButton />
            </>
          )}
        </div>
      </LocaleProvider>
    </SiteSettingsProvider>
  );
}

export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <WeatherProvider>
      <Suspense fallback={<SiteChromeFallback />}>
        <SiteChrome>{children}</SiteChrome>
      </Suspense>
    </WeatherProvider>
  );
}
