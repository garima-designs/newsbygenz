"use client";

import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { DEFAULT_LOCALE, LOCALE_COOKIE_NAME, resolveLocale, type Locale } from "@/i18n/config";
import { getMessages, type Messages } from "@/i18n/messages";

interface LocaleContextValue {
  locale: Locale;
  messages: Messages;
  setLocale: (next: Locale) => void;
}

const LocaleContext = createContext<LocaleContextValue>({
  locale: DEFAULT_LOCALE,
  messages: getMessages(DEFAULT_LOCALE),
  setLocale: () => {},
});

const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

interface LocaleProviderProps {
  initialLocale?: Locale;
  syncUrlQuery?: boolean;
  children: ReactNode;
}

export function LocaleProvider({
  initialLocale = DEFAULT_LOCALE,
  syncUrlQuery = true,
  children,
}: LocaleProviderProps) {
  const router = useRouter();
  const [prevInitial, setPrevInitial] = useState<Locale>(initialLocale);
  const [locale, setLocaleState] = useState<Locale>(initialLocale);

  if (initialLocale !== prevInitial) {
    setPrevInitial(initialLocale);
    setLocaleState(initialLocale);
  }

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const setLocale = useCallback(
    (next: Locale) => {
      const resolved = resolveLocale(next);
      if (resolved === locale) return;

      document.cookie = `${LOCALE_COOKIE_NAME}=${resolved}; path=/; max-age=${ONE_YEAR_SECONDS}; samesite=lax`;
      document.documentElement.lang = resolved;
      setLocaleState(resolved);

      if (syncUrlQuery && typeof window !== "undefined") {
        const url = new URL(window.location.href);
        if (resolved === "hi") {
          url.searchParams.set("lang", "hi");
        } else {
          url.searchParams.delete("lang");
        }
        window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
      }

      router.refresh();
    },
    [locale, router, syncUrlQuery]
  );

  const messages = getMessages(locale);

  return (
    <LocaleContext.Provider value={{ locale, messages, setLocale }}>
      {children}
    </LocaleContext.Provider>
  );
}

export function useLocale(): LocaleContextValue {
  return useContext(LocaleContext);
}

export function useMessages(): Messages {
  return useContext(LocaleContext).messages;
}
