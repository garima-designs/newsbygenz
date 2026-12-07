import type { ReactNode } from "react";
import { BackToTopButton } from "@/components/layout/BackToTopButton";
import { CategoryNav } from "@/components/layout/CategoryNav";
import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import { RouteTransitionController } from "@/components/providers/RouteTransitionController";
import { LocaleProvider } from "@/i18n/context";
import { getMessages } from "@/i18n/messages";
import { getRequestLocale } from "@/i18n/server";

export default async function SiteLayout({ children }: { children: ReactNode }) {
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
