"use client";

import { useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { DEFAULT_LOCALE, LOCALE_COOKIE_NAME, resolveLocale, type Locale } from "@/i18n/config";
import { getMessages, type Messages } from "@/i18n/messages";

export interface ArticleLanguageAvailability {
  hasEn: boolean;
  hasHi: boolean;
}

interface LocaleContextValue {
  locale: Locale;
  messages: Messages;
  setLocale: (next: Locale) => void;
  languageNotice: string | null;
  dismissLanguageNotice: () => void;
  registerArticleAvailability: (availability: ArticleLanguageAvailability | null) => void;
}

const LocaleContext = createContext<LocaleContextValue>({
  locale: DEFAULT_LOCALE,
  messages: getMessages(DEFAULT_LOCALE),
  setLocale: () => {},
  languageNotice: null,
  dismissLanguageNotice: () => {},
  registerArticleAvailability: () => {},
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
  const [languageNotice, setLanguageNotice] = useState<string | null>(null);
  const availabilityRef = useRef<ArticleLanguageAvailability | null>(null);
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  if (initialLocale !== prevInitial) {
    setPrevInitial(initialLocale);
    setLocaleState(initialLocale);
  }

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    };
  }, []);

  const dismissLanguageNotice = useCallback(() => {
    if (noticeTimerRef.current) {
      clearTimeout(noticeTimerRef.current);
      noticeTimerRef.current = null;
    }
    setLanguageNotice(null);
  }, []);

  const registerArticleAvailability = useCallback(
    (availability: ArticleLanguageAvailability | null) => {
      availabilityRef.current = availability;
    },
    []
  );

  const setLocale = useCallback(
    (next: Locale) => {
      const resolved = resolveLocale(next);
      if (resolved === locale) return;

      document.cookie = `${LOCALE_COOKIE_NAME}=${resolved}; path=/; max-age=${ONE_YEAR_SECONDS}; samesite=lax`;
      document.documentElement.lang = resolved;
      setLocaleState(resolved);

      const avail = availabilityRef.current;
      const missingTargetOnArticle =
        avail !== null &&
        ((resolved === "hi" && !avail.hasHi) || (resolved === "en" && !avail.hasEn));

      if (missingTargetOnArticle) {
        const msgSet = getMessages(resolved);
        const noticeText =
          resolved === "hi"
            ? msgSet.article.unavailableInSelectedHi
            : msgSet.article.unavailableInSelectedEn;
        setLanguageNotice(noticeText);
        if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
        noticeTimerRef.current = setTimeout(() => {
          setLanguageNotice(null);
        }, 6500);

        availabilityRef.current = null;
        router.push(resolved === "hi" ? "/?lang=hi" : "/");
        return;
      }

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
    <LocaleContext.Provider
      value={{
        locale,
        messages,
        setLocale,
        languageNotice,
        dismissLanguageNotice,
        registerArticleAvailability,
      }}
    >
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
