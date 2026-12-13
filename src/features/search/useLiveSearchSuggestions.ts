"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useSiteSettings } from "@/components/providers/SiteSettingsContext";
import { useLocale, useMessages } from "@/i18n/context";
import { CATEGORIES, resolveCategoryDisplayName } from "@/lib/categories.config";
import {
  addRecentSearch,
  clearRecentSearches,
  getRecentSearchesSnapshot,
  subscribeRecentSearches,
} from "@/lib/recentSearches";
import type { Article, CategoryConfig } from "@/types";

export interface MatchingCategoryItem {
  slug: string;
  label: string;
}

const EMPTY_SEARCHES: readonly string[] = [];

export function useLiveSearchSuggestions(query: string, active: boolean, debounceMs = 250) {
  const { locale } = useLocale();
  const messages = useMessages();
  const { activeCategories, navCategories } = useSiteSettings();
  const [articles, setArticles] = useState<Article[]>([]);
  const [loading, setLoading] = useState(false);

  const recentSearches = useSyncExternalStore(
    subscribeRecentSearches,
    getRecentSearchesSnapshot,
    () => EMPTY_SEARCHES
  );

  const trimmed = query.trim();

  useEffect(() => {
    if (!active || !trimmed) {
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        setLoading(true);
        const res = await fetch(
          `/api/search?q=${encodeURIComponent(trimmed)}&locale=${locale}&limit=5`,
          { signal: controller.signal }
        );
        if (!res.ok) {
          if (!controller.signal.aborted) setLoading(false);
          return;
        }
        const payload = (await res.json()) as { articles?: Article[] };
        if (!controller.signal.aborted) {
          setArticles(Array.isArray(payload.articles) ? payload.articles.slice(0, 5) : []);
          setLoading(false);
        }
      } catch {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }, debounceMs);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [active, debounceMs, locale, trimmed]);

  const matchingCategories = useMemo<MatchingCategoryItem[]>(() => {
    const qLower = trimmed.toLowerCase();
    if (!qLower) return [];

    const pool: readonly CategoryConfig[] =
      navCategories && navCategories.length > 0
        ? navCategories
        : activeCategories && activeCategories.length > 0
          ? activeCategories
          : CATEGORIES;

    const matched: MatchingCategoryItem[] = [];
    for (const cat of pool) {
      const displayLabel = resolveCategoryDisplayName(
        cat.slug,
        locale,
        pool,
        messages.categories
      );
      const candidates = [cat.label, cat.labelHi ?? "", cat.slug, displayLabel]
        .join(" ")
        .toLowerCase();
      if (candidates.includes(qLower)) {
        matched.push({ slug: cat.slug, label: displayLabel });
      }
      if (matched.length >= 3) break;
    }
    return matched;
  }, [activeCategories, locale, messages.categories, navCategories, trimmed]);

  function saveSearch(term: string) {
    addRecentSearch(term);
  }

  function clearRecent() {
    clearRecentSearches();
  }

  return {
    articles: active && trimmed ? articles : [],
    matchingCategories,
    recentSearches,
    loading: active && trimmed ? loading : false,
    saveSearch,
    clearRecent,
  };
}
