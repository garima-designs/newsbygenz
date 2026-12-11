"use client";

import { Languages, X } from "lucide-react";
import { useLocale } from "@/i18n/context";

export function LanguageNoticeBanner() {
  const { languageNotice, dismissLanguageNotice, locale } = useLocale();
  if (!languageNotice) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="language-unavailable-notice"
      lang={locale}
      className="animate-lang-swap border-b border-brand-blue/25 bg-brand-blue/10 text-text"
    >
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3 px-4 py-2.5 text-xs font-semibold sm:px-6 md:px-10">
        <div className="flex items-center gap-2">
          <Languages className="h-4 w-4 shrink-0 text-brand-blue" aria-hidden="true" />
          <span>{languageNotice}</span>
        </div>
        <button
          type="button"
          onClick={dismissLanguageNotice}
          aria-label={locale === "hi" ? "सूचना बंद करें" : "Dismiss notice"}
          className="inline-flex h-6 w-6 items-center justify-center rounded-full text-muted transition-colors hover:bg-surface hover:text-text"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
