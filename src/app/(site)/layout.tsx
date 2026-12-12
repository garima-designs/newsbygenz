import Link from "next/link";
import Script from "next/script";
import type { ReactNode } from "react";
import { BackToTopButton } from "@/components/layout/BackToTopButton";
import { CategoryNav } from "@/components/layout/CategoryNav";
import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import { LanguageNoticeBanner } from "@/components/layout/LanguageNoticeBanner";
import { RouteTransitionController } from "@/components/providers/RouteTransitionController";
import { SiteSettingsProvider } from "@/components/providers/SiteSettingsContext";
import { LocaleProvider } from "@/i18n/context";
import { getMessages } from "@/i18n/messages";
import { getRequestLocale } from "@/i18n/server";
import { getCachedActiveCategories, getCachedSiteSettings } from "@/services/cachedContent";

export default async function SiteLayout({ children }: { children: ReactNode }) {
  const [siteSettings, activeCategories] = await Promise.all([
    getCachedSiteSettings(),
    getCachedActiveCategories(),
  ]);
  const navCategories = activeCategories.filter((c) => c.showInNav !== false);
  const locale = await getRequestLocale(siteSettings.defaultLanguage);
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

        {siteSettings.announcementBanner.enabled && siteSettings.announcementBanner.text.trim() && (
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
                Maintenance Mode
              </span>
              <h1 className="font-display text-3xl text-text">
                {siteSettings.siteName} will be right back
              </h1>
              <p className="text-sm leading-relaxed text-muted">
                We&apos;re performing a quick scheduled newsroom update. Please check back shortly.
              </p>
              <Link
                href="/admin"
                className="inline-flex rounded-pill border border-border bg-bg px-4 py-2 text-xs font-semibold text-muted hover:text-brand-blue"
              >
                Staff Login →
              </Link>
            </div>
          </main>
        ) : (
          <>
            <Header />
            <CategoryNav />
            <LanguageNoticeBanner />
            <RouteTransitionController />
            <main id="main" className="flex-1 overflow-x-clip">
              {children}
            </main>
            <Footer
              locale={locale}
              siteSettings={siteSettings}
              navCategories={navCategories}
            />
            <BackToTopButton />
          </>
        )}
      </LocaleProvider>
    </SiteSettingsProvider>
  );
}
