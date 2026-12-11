"use client";

import type { Locale } from "@/i18n/config";
import { useLocale, useMessages } from "@/i18n/context";
import { cn, withDefaultDisplay } from "@/lib/utils";

const LANGUAGES: ReadonlyArray<{
  code: string;
  locale: Locale;
}> = [
  { code: "EN", locale: "en" },
  { code: "हिन्दी", locale: "hi" },
];

interface LanguageSwitcherProps {
  className?: string;
  compact?: boolean;
  size?: "default" | "mobile";
}

export function LanguageSwitcher({
  className,
  compact = false,
  size = "default",
}: LanguageSwitcherProps) {
  const { locale, setLocale } = useLocale();
  const messages = useMessages();
  const isHindi = locale === "hi";
  const isMobileHeader = size === "mobile";

  return (
    <div
      role="group"
      aria-label={messages.language.selectAria}
      data-testid={
        compact
          ? "drawer-language-switcher"
          : isMobileHeader
            ? "mobile-header-language-switcher"
            : "header-language-switcher"
      }
      className={cn(
        "relative grid grid-cols-2 items-center rounded-pill border border-border bg-surface-glass p-0.5 shadow-card backdrop-blur-glass",
        compact
          ? "h-10 w-full"
          : isMobileHeader
            ? "h-9 min-w-[86px]"
            : "h-11 min-w-[116px] md:h-10 xl:min-w-[126px]",
        withDefaultDisplay("inline-grid", className)
      )}
    >
      {/* Animated sliding pill indicator */}
      <span
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute top-0.5 bottom-0.5 left-0.5 w-[calc(50%-2px)] rounded-pill bg-brand-blue shadow-sm transition-transform duration-200 ease-[var(--ease-out)] motion-reduce:transition-none",
          isHindi ? "translate-x-full" : "translate-x-0"
        )}
      />

      {LANGUAGES.map((item) => {
        const active = locale === item.locale;
        return (
          <button
            key={item.locale}
            type="button"
            lang={item.locale === "hi" ? "hi" : "en"}
            aria-pressed={active}
            aria-label={item.locale === "hi" ? messages.language.hindi : messages.language.english}
            onClick={() => setLocale(item.locale)}
            className={cn(
              "relative z-10 inline-flex h-full items-center justify-center rounded-pill font-bold whitespace-nowrap transition-colors duration-150 motion-reduce:transition-none",
              isMobileHeader ? "px-1.5 text-[10px]" : "px-2.5 text-xs",
              active ? "text-on-brand" : "text-muted hover:text-text"
            )}
          >
            {item.code}
          </button>
        );
      })}
    </div>
  );
}
