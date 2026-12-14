"use client";

import { useEffect, useState } from "react";
import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import { SiteSettingsProvider } from "@/components/providers/SiteSettingsContext";
import { useTheme, type ThemePreference } from "@/components/providers/ThemeProvider";
import { LocaleProvider } from "@/i18n/context";
import type { Locale } from "@/i18n/config";
import { ArticlePageView } from "@/features/articles/ArticlePageView";
import type { TocHeading } from "@/features/articles/articleHtml.utils";
import type { Article, CategoryConfig } from "@/types";
import type { SiteSettingsDto } from "@/types/settings";

interface PreviewFrameClientProps {
  article: Article;
  safeBodyHtml: string;
  toc: TocHeading[];
  safeBodyHtmlHi?: string;
  tocHi?: TocHeading[];
  relatedArticles: Article[];
  trendingArticles: Article[];
  moreInCategory: Article[];
  moreByAuthor: Article[];
  adjacent: { prev: Article | null; next: Article | null };
  activeCategories: CategoryConfig[];
  siteSettings: SiteSettingsDto;
  initialLocale: Locale;
  initialTheme: ThemePreference;
}

export function PreviewFrameClient({
  article,
  safeBodyHtml,
  toc,
  safeBodyHtmlHi,
  tocHi,
  relatedArticles,
  trendingArticles,
  moreInCategory,
  moreByAuthor,
  adjacent,
  activeCategories,
  siteSettings,
  initialLocale,
  initialTheme,
}: PreviewFrameClientProps) {
  const { setTheme } = useTheme();
  const [previewLocale, setPreviewLocale] = useState<Locale>(initialLocale);
  const [previewTheme, setPreviewTheme] = useState<ThemePreference>(initialTheme);

  // Sync theme explicitly inside this isolated preview document without persisting global cookies
  useEffect(() => {
    setTheme(previewTheme);
  }, [previewTheme, setTheme]);

  // Listen to parent LivePreviewModal control messages (same-origin verified)
  useEffect(() => {
    function handleMessage(event: MessageEvent) {
      if (event.origin !== window.location.origin) return;
      const data = event.data as {
        type?: string;
        theme?: ThemePreference;
        lang?: Locale;
      } | null;
      if (!data || data.type !== "KBG_PREVIEW_CONTROL") return;

      if (data.theme === "light" || data.theme === "dark" || data.theme === "system") {
        setPreviewTheme(data.theme);
      }
      if (data.lang === "en" || data.lang === "hi") {
        setPreviewLocale(data.lang);
      }
    }

    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, []);

  return (
    <SiteSettingsProvider settings={siteSettings} navCategories={activeCategories}>
      <LocaleProvider initialLocale={previewLocale} syncUrlQuery={false}>
        <div
          key={previewLocale}
          lang={previewLocale}
          data-preview-theme={previewTheme}
          className="site-public-shell animate-lang-swap flex min-h-screen flex-col bg-bg text-text transition-[background-color,color] duration-200 motion-reduce:transition-none"
        >
          <Header />
          <main className="flex-1 overflow-x-clip">
            <ArticlePageView
              article={article}
              safeBodyHtml={safeBodyHtml}
              toc={toc}
              safeBodyHtmlHi={safeBodyHtmlHi}
              tocHi={tocHi}
              initialArticleLang={previewLocale}
              relatedArticles={relatedArticles}
              trendingArticles={trendingArticles}
              moreInCategory={moreInCategory}
              moreByAuthor={moreByAuthor}
              adjacent={adjacent}
              activeCategories={activeCategories}
              isPreview
            />
          </main>
          <Footer locale={previewLocale} siteSettings={siteSettings} />
        </div>
      </LocaleProvider>
    </SiteSettingsProvider>
  );
}
