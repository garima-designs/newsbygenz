"use client";

import type { Locale } from "@/i18n/config";
import { useLocale, useMessages } from "@/i18n/context";
import { cn, withDefaultDisplay } from "@/lib/utils";

const LANGUAGES: ReadonlyArray<{
  topLabel: string;
  bottomLabel: string;
  locale: Locale;
}> = [
  { topLabel: "EN", bottomLabel: "English", locale: "en" },
  { topLabel: "अ", bottomLabel: "हिन्दी", locale: "hi" },
];

interface LanguageSwitcherProps {
  className?: string;
  compact?: boolean;
  size?: "default" | "mobile";
  testId?: string;
}

export function LanguageSwitcher({
  className,
  compact = false,
  size = "default",
  testId,
}: LanguageSwitcherProps) {
  const { locale, setLocale, prefetchLocale } = useLocale();
  const messages = useMessages();
  const isHindi = locale === "hi";
  const isMobileHeader = size === "mobile";

  return (
    <div
      role="group"
      aria-label={messages.language.selectAria}
      data-testid={
        testId ??
        (compact
          ? "drawer-language-switcher"
          : isMobileHeader
            ? "mobile-header-language-switcher"
            : "header-language-switcher")
      }
      className={cn(
        "relative items-center rounded-[14px] border border-border bg-[var(--lang-shell-bg)] p-1 shadow-card backdrop-blur-md",
        compact
          ? "h-[52px] w-full"
          : isMobileHeader
            ? "h-11 min-w-[116px]"
            : "h-[48px] min-w-[126px] shrink-0 lg:min-w-[134px]",
        withDefaultDisplay("inline-flex", className)
      )}
    >
      <div className="relative grid h-full w-full grid-cols-2 items-stretch">
        {/* Subtle neutral sliding selection highlight + bottom brand-red indicator bar */}
        <span
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute top-0 bottom-0 left-0 flex w-1/2 flex-col items-center justify-end rounded-[10px] bg-[var(--lang-active-bg)] pb-[3px] shadow-[var(--lang-active-shadow)] transition-transform duration-[250ms] ease-[var(--ease-out)] motion-reduce:transition-none",
            isHindi ? "translate-x-full" : "translate-x-0"
          )}
        >
          <span className="block h-[2.5px] w-7 rounded-full bg-brand-red" />
        </span>

        {LANGUAGES.map((item) => {
          const active = locale === item.locale;
          const isDevanagari = item.locale === "hi";
          return (
            <button
              key={item.locale}
              type="button"
              lang={isDevanagari ? "hi" : "en"}
              aria-pressed={active}
              aria-label={isDevanagari ? messages.language.hindi : messages.language.english}
              onClick={() => setLocale(item.locale)}
              onMouseEnter={() => prefetchLocale(item.locale)}
              onFocus={() => prefetchLocale(item.locale)}
              className={cn(
                "relative z-10 flex h-full w-full flex-col items-center justify-center rounded-[10px] px-2 pb-1 text-center transition-colors duration-200 ease-[var(--ease-out)] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none motion-reduce:transition-none",
                active
                  ? "text-[var(--heading)]"
                  : "text-[var(--text-secondary)] hover:bg-[var(--site-control-glass)] hover:text-[var(--heading)]"
              )}
            >
              <span
                className={cn(
                  "block leading-none font-bold",
                  isDevanagari
                    ? "text-[13.5px] font-[var(--font-devanagari)]"
                    : "font-sans text-[12.5px] tracking-[0.02em]"
                )}
              >
                {item.topLabel}
              </span>
              <span
                className={cn(
                  "mt-0.5 block leading-none font-medium whitespace-nowrap",
                  isDevanagari
                    ? "text-[10px] font-[var(--font-devanagari)]"
                    : "font-sans text-[10px]"
                )}
              >
                {item.bottomLabel}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
