"use client";

import { useEffect, useRef, useState } from "react";
import type { Locale } from "@/i18n/config";
import { useLocale, useMessages } from "@/i18n/context";
import { cn, withDefaultDisplay } from "@/lib/utils";

type LanguageCode = "EN" | "HI";

const LANGUAGES: ReadonlyArray<{
  code: LanguageCode;
  locale: Locale;
  labelKey: "english" | "hindi";
}> = [
  { code: "EN", locale: "en", labelKey: "english" },
  { code: "HI", locale: "hi", labelKey: "hindi" },
];

interface LanguageSwitcherProps {
  className?: string;
  compact?: boolean;
}

export function LanguageSwitcher({ className, compact = false }: LanguageSwitcherProps) {
  const { locale, setLocale } = useLocale();
  const messages = useMessages();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const currentCode: LanguageCode = locale === "hi" ? "HI" : "EN";

  useEffect(() => {
    if (!open) return;

    function handlePointerDown(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  return (
    <div
      ref={containerRef}
      className={cn("relative", withDefaultDisplay("inline-block", className))}
    >
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={`${messages.language.selectAria} (${currentCode})`}
        aria-haspopup="menu"
        aria-expanded={open}
        className={cn(
          "inline-flex h-11 items-center gap-1.5 rounded-pill border border-border bg-surface-glass px-2.5 text-sm font-semibold text-text shadow-card backdrop-blur-glass transition-colors hover:border-border-strong hover:bg-surface-glass-strong motion-reduce:transition-none md:h-10 xl:px-3",
          compact && "w-full justify-between px-4"
        )}
      >
        <span className="inline-flex items-center gap-1.5">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.8}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className="h-4 w-4 shrink-0"
          >
            <circle cx="12" cy="12" r="10" />
            <path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20M2 12h20" />
          </svg>
          <span>{currentCode}</span>
        </span>
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className={cn(
            "h-3.5 w-3.5 transition-transform motion-reduce:transition-none",
            open && "rotate-180"
          )}
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {open && (
        <div
          role="menu"
          aria-label={messages.language.optionsAria}
          className="absolute right-0 z-50 mt-2 w-36 rounded-card-sm border border-border bg-surface-glass-strong p-1.5 shadow-glass backdrop-blur-glass"
        >
          {LANGUAGES.map((item) => {
            const isSelected = item.locale === locale;
            return (
              <button
                key={item.code}
                type="button"
                role="menuitemradio"
                aria-checked={isSelected}
                onClick={() => {
                  setLocale(item.locale);
                  setOpen(false);
                }}
                className={cn(
                  "flex min-h-11 w-full items-center justify-between rounded-thumb px-3 py-2 text-left text-sm font-medium transition-colors motion-reduce:transition-none xl:min-h-9",
                  isSelected ? "bg-brand-blue text-on-brand" : "text-text hover:bg-surface-glass"
                )}
              >
                <span>{messages.language[item.labelKey]}</span>
                <span className="text-xs opacity-80">{item.code}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
