"use client";

import { usePathname, useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  useTransition,
  type ReactNode,
} from "react";
import { DEFAULT_LOCALE, LOCALE_COOKIE_NAME, resolveLocale, type Locale } from "@/i18n/config";
import { getMessages, type Messages } from "@/i18n/messages";

export interface ArticleLanguageAvailability {
  hasEn: boolean;
  hasHi: boolean;
}

interface LocaleContextValue {
  inProvider: boolean;
  locale: Locale;
  messages: Messages;
  isSwitching: boolean;
  setLocale: (next: Locale) => void;
  prefetchLocale: (target: Locale) => void;
  languageNotice: string | null;
  dismissLanguageNotice: () => void;
  registerArticleAvailability: (availability: ArticleLanguageAvailability | null) => void;
}

const LocaleContext = createContext<LocaleContextValue>({
  inProvider: false,
  locale: DEFAULT_LOCALE,
  messages: getMessages(DEFAULT_LOCALE),
  isSwitching: false,
  setLocale: () => {},
  prefetchLocale: () => {},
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

function buildLocaleRouteHref(pathname: string, targetLocale: Locale): string {
  if (typeof window === "undefined") {
    return `${pathname}?lang=${targetLocale}`;
  }
  const url = new URL(window.location.href);
  url.pathname = pathname || url.pathname;
  url.searchParams.set("lang", targetLocale);
  return `${url.pathname}${url.search}${url.hash}`;
}

export function LocaleProvider({
  initialLocale = DEFAULT_LOCALE,
  syncUrlQuery = true,
  children,
}: LocaleProviderProps) {
  const router = useRouter();
  const pathname = usePathname() || "/";
  const [isPending, startTransition] = useTransition();
  const [prevInitial, setPrevInitial] = useState<Locale>(initialLocale);
  const [locale, setLocaleState] = useState<Locale>(initialLocale);
  const [languageNotice, setLanguageNotice] = useState<string | null>(null);
  const availabilityRef = useRef<ArticleLanguageAvailability | null>(null);
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prefetchedRef = useRef<Set<string>>(new Set());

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

  const prefetchLocale = useCallback(
    (target: Locale) => {
      const resolved = resolveLocale(target);
      const href = buildLocaleRouteHref(pathname, resolved);
      if (prefetchedRef.current.has(href)) return;
      prefetchedRef.current.add(href);
      router.prefetch?.(href);
    },
    [pathname, router]
  );

  // Prefetch the alternate language version of the current route once browser is idle
  useEffect(() => {
    const other: Locale = locale === "en" ? "hi" : "en";
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };

    if (typeof win.requestIdleCallback === "function") {
      const idleId = win.requestIdleCallback(() => prefetchLocale(other), { timeout: 1200 });
      return () => win.cancelIdleCallback?.(idleId);
    }

    const timer = window.setTimeout(() => prefetchLocale(other), 500);
    return () => window.clearTimeout(timer);
  }, [locale, pathname, prefetchLocale]);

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
        startTransition(() => {
          router.replace(resolved === "hi" ? "/?lang=hi" : "/?lang=en", { scroll: false });
        });
        return;
      }

      if (syncUrlQuery && typeof window !== "undefined") {
        const nextHref = buildLocaleRouteHref(pathname, resolved);
        startTransition(() => {
          router.replace(nextHref, { scroll: false });
        });
      }
    },
    [locale, pathname, router, syncUrlQuery]
  );

  const messages = getMessages(locale);

  return (
    <LocaleContext.Provider
      value={{
        inProvider: true,
        locale,
        messages,
        isSwitching: isPending,
        setLocale,
        prefetchLocale,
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
