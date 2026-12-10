"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

export type ThemePreference = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";

export const THEME_STORAGE_KEY = "kbg-theme";
export const THEME_COOKIE_NAME = "kbg-theme";
const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

interface ThemeContextValue {
  theme: ThemePreference;
  resolvedTheme: ResolvedTheme;
  setTheme: (next: ThemePreference) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: "system",
  resolvedTheme: "light",
  setTheme: () => {},
  toggleTheme: () => {},
});

function readCookieTheme(): ThemePreference | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(/(?:^|;\s*)kbg-theme=(light|dark|system)(?:;|$)/);
  return (match?.[1] as ThemePreference | undefined) ?? null;
}

function getSystemTheme(): ResolvedTheme {
  if (typeof window === "undefined" || !window.matchMedia) return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function resolvePreference(pref: ThemePreference): ResolvedTheme {
  if (pref === "light" || pref === "dark") return pref;
  return getSystemTheme();
}

export function applyThemeToDocument(pref: ThemePreference): ResolvedTheme {
  const resolved = resolvePreference(pref);
  if (typeof document === "undefined") return resolved;
  const root = document.documentElement;
  root.dataset.theme = resolved;
  root.classList.remove("light", "dark");
  root.classList.add(resolved);
  root.style.colorScheme = resolved;
  return resolved;
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemePreference>("system");
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>("light");

  // Sync client preference after hydration from query override (preview), localStorage, cookie, or system
  useEffect(() => {
    let initialPref: ThemePreference = "system";
    let isPreviewOverride = false;
    try {
      if (window.location.pathname.startsWith("/admin/preview")) {
        const qp = new URLSearchParams(window.location.search).get("theme");
        if (qp === "light" || qp === "dark" || qp === "system") {
          initialPref = qp;
          isPreviewOverride = true;
        }
      }
      if (!isPreviewOverride) {
        const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
        if (stored === "light" || stored === "dark" || stored === "system") {
          initialPref = stored;
        } else {
          const cookiePref = readCookieTheme();
          if (cookiePref) initialPref = cookiePref;
        }
      }
    } catch {
      const cookiePref = readCookieTheme();
      if (cookiePref) initialPref = cookiePref;
    }

    const resolved = applyThemeToDocument(initialPref);
    const raf = requestAnimationFrame(() => {
      setThemeState(initialPref);
      setResolvedTheme(resolved);
    });

    const mql = window.matchMedia?.("(prefers-color-scheme: dark)");
    const onSystemChange = () => {
      if (initialPref === "system") {
        setResolvedTheme(applyThemeToDocument("system"));
      }
    };
    mql?.addEventListener?.("change", onSystemChange);

    return () => {
      cancelAnimationFrame(raf);
      mql?.removeEventListener?.("change", onSystemChange);
    };
  }, []);

  // Re-listen to system preference changes cleanly when active preference === "system"
  useEffect(() => {
    if (theme !== "system") return;
    const mql = window.matchMedia?.("(prefers-color-scheme: dark)");
    if (!mql) return;
    const onChange = () => setResolvedTheme(applyThemeToDocument("system"));
    mql.addEventListener?.("change", onChange);
    return () => mql.removeEventListener?.("change", onChange);
  }, [theme]);

  const setTheme = useCallback((next: ThemePreference) => {
    const isIsolatedPreview =
      typeof window !== "undefined" && window.location.pathname.startsWith("/admin/preview");
    if (!isIsolatedPreview) {
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        // Ignore storage quota / privacy mode restrictions
      }
      document.cookie = `${THEME_COOKIE_NAME}=${next}; path=/; max-age=${ONE_YEAR_SECONDS}; samesite=lax`;
    }
    setThemeState(next);
    setResolvedTheme(applyThemeToDocument(next));
  }, []);

  const toggleTheme = useCallback(() => {
    const currentResolved = resolvePreference(theme);
    const next: ThemePreference = currentResolved === "dark" ? "light" : "dark";
    setTheme(next);
  }, [theme, setTheme]);

  return (
    <ThemeContext.Provider value={{ theme, resolvedTheme, setTheme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
