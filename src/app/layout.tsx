import type { Metadata, Viewport } from "next";
import { Suspense, type ReactNode } from "react";
import { BackToTopButton } from "@/components/layout/BackToTopButton";
import { CategoryNav } from "@/components/layout/CategoryNav";
import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import { ThemeProvider } from "@/components/providers/ThemeProvider";
import { LocaleProvider } from "@/i18n/context";
import { RouteTransitionController } from "@/components/providers/RouteTransitionController";
import { getMessages } from "@/i18n/messages";
import { getRequestLocale } from "@/i18n/server";
import { fontVariablesClassName } from "@/lib/fonts";
import { SITE_CONFIG } from "@/lib/site.config";
import "@/styles/globals.css";

const LOCALE_INIT_SCRIPT = `(function(){try{var m=document.cookie.match(/(?:^|; )kbg-locale=([^;]+)/);if(m&&decodeURIComponent(m[1]).toLowerCase().indexOf('hi')===0){document.documentElement.lang='hi';}else{document.documentElement.lang='en';}}catch(e){}})();`;
const MOTION_INIT_SCRIPT = `(function(){try{var r=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;if(!r){document.documentElement.dataset.motion='js';if(!sessionStorage.getItem('kbg-intro-seen')){document.documentElement.dataset.intro='play';sessionStorage.setItem('kbg-intro-seen','1');}else{document.documentElement.dataset.intro='skip';}}else{document.documentElement.dataset.intro='skip';}}catch(e){document.documentElement.dataset.intro='skip';}})();`;

async function LocaleShell({ children }: { children: ReactNode }) {
  const locale = await getRequestLocale();
  const messages = getMessages(locale);

  return (
    <LocaleProvider initialLocale={locale}>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-pill focus:bg-brand-blue focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-on-brand focus:shadow-glass"
      >
        {messages.header.skipToContent}
      </a>
      <Header />
      <CategoryNav />
      <RouteTransitionController />
      <main id="main" className="flex-1 overflow-x-clip">
        {children}
      </main>
      <Footer locale={locale} />
      <BackToTopButton />
    </LocaleProvider>
  );
}

export const metadata: Metadata = {
  metadataBase: new URL(SITE_CONFIG.url),
  title: {
    default: `${SITE_CONFIG.name} — ${SITE_CONFIG.tagline}`,
    template: `%s | ${SITE_CONFIG.name}`,
  },
  description: SITE_CONFIG.description,
  openGraph: {
    type: "website",
    siteName: SITE_CONFIG.name,
    title: `${SITE_CONFIG.name} — ${SITE_CONFIG.tagline}`,
    description: SITE_CONFIG.description,
    images: [
      {
        url: SITE_CONFIG.brandAssets.logoAppIcon,
        width: 1024,
        height: 1024,
        alt: SITE_CONFIG.name,
      },
    ],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#EEF2F8" },
    { media: "(prefers-color-scheme: dark)", color: "#060B17" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      suppressHydrationWarning
      className={fontVariablesClassName}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: LOCALE_INIT_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: MOTION_INIT_SCRIPT }} />
        <noscript>
          <style>{`[data-reveal],[data-reveal-child],[data-reveal-group]>*{opacity:1!important;transform:none!important;clip-path:none!important;}`}</style>
        </noscript>
      </head>
      <body
        suppressHydrationWarning
        className="flex min-h-screen flex-col bg-bg font-sans text-text antialiased"
      >
        <ThemeProvider>
          <Suspense fallback={<div className="min-h-screen bg-bg" />}>
            <LocaleShell>{children}</LocaleShell>
          </Suspense>
        </ThemeProvider>
      </body>
    </html>
  );
}
