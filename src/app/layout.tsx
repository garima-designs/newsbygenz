import type { Metadata, Viewport } from "next";
import { Suspense, type ReactNode } from "react";
import { ThemeProvider } from "@/components/providers/ThemeProvider";
import { fontVariablesClassName } from "@/lib/fonts";
import { SITE_CONFIG } from "@/lib/site.config";
import "@/styles/globals.css";

const THEME_INIT_SCRIPT = `(function(){try{var p=null;if(window.location.pathname.indexOf('/admin/preview')===0){var qt=new URLSearchParams(window.location.search).get('theme');if(qt==='light'||qt==='dark'||qt==='system')p=qt;}if(!p)p=localStorage.getItem('kbg-theme');if(!p){var m=document.cookie.match(/(?:^|; )kbg-theme=(light|dark|system)/);if(m)p=m[1];}var r=p==='dark'||p==='light'?p:(window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');var el=document.documentElement;el.dataset.theme=r;el.classList.remove('light','dark');el.classList.add(r);el.style.colorScheme=r;}catch(e){}})();`;
const LOCALE_INIT_SCRIPT = `(function(){try{var sp=new URLSearchParams(window.location.search).get('lang');if(sp==='hi'||sp==='en'){document.documentElement.lang=sp;return;}var m=document.cookie.match(/(?:^|; )kbg-locale=([^;]+)/);if(m&&decodeURIComponent(m[1]).toLowerCase().indexOf('hi')===0){document.documentElement.lang='hi';}else{document.documentElement.lang='en';}}catch(e){}})();`;
const MOTION_INIT_SCRIPT = `(function(){try{var r=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;if(!r){document.documentElement.dataset.motion='js';if(!sessionStorage.getItem('kbg-intro-seen')){document.documentElement.dataset.intro='play';sessionStorage.setItem('kbg-intro-seen','1');}else{document.documentElement.dataset.intro='skip';}}else{document.documentElement.dataset.intro='skip';}}catch(e){document.documentElement.dataset.intro='skip';}})();`;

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
    { media: "(prefers-color-scheme: light)", color: "#F6F8FC" },
    { media: "(prefers-color-scheme: dark)", color: "#070B1A" },
  ],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      suppressHydrationWarning
      className={fontVariablesClassName}
    >
      <head>
        <link rel="preconnect" href="https://res.cloudinary.com" crossOrigin="anonymous" />
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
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
          <Suspense fallback={<div className="min-h-screen bg-bg" />}>{children}</Suspense>
        </ThemeProvider>
      </body>
    </html>
  );
}
