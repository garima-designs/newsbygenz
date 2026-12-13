"use client";

import type { ReactNode } from "react";
import { useLocale } from "@/i18n/context";
import { cn } from "@/lib/utils";

export function LocaleMain({ children }: { children: ReactNode }) {
  const { locale, isSwitching } = useLocale();

  return (
    <main
      id="main"
      data-locale={locale}
      className={cn(
        "flex-1 overflow-x-clip transition-opacity duration-[180ms] ease-[var(--ease-out)] motion-reduce:transition-none",
        isSwitching ? "opacity-80" : "opacity-100"
      )}
    >
      {children}
    </main>
  );
}
