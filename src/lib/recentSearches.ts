"use client";

export const RECENT_SEARCHES_KEY = "khabar:recent-searches";
const MAX_RECENT_SEARCHES = 6;
const EMPTY_SEARCHES: readonly string[] = [];

const listeners = new Set<() => void>();
let cachedRaw: string | null = null;
let cachedSnapshot: readonly string[] = EMPTY_SEARCHES;

function emitRecentChange() {
  for (const listener of listeners) {
    listener();
  }
}

export function subscribeRecentSearches(listener: () => void): () => void {
  listeners.add(listener);
  if (typeof window === "undefined") {
    return () => {
      listeners.delete(listener);
    };
  }
  const onStorage = (event: StorageEvent) => {
    if (event.key === RECENT_SEARCHES_KEY) {
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function readRecentSearches(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(RECENT_SEARCHES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
      .map((item) => item.trim())
      .slice(0, MAX_RECENT_SEARCHES);
  } catch {
    return [];
  }
}

export function getRecentSearchesSnapshot(): readonly string[] {
  if (typeof window === "undefined") return EMPTY_SEARCHES;
  try {
    const raw = window.localStorage.getItem(RECENT_SEARCHES_KEY);
    if (raw === cachedRaw) {
      return cachedSnapshot;
    }
    cachedRaw = raw;
    if (!raw) {
      cachedSnapshot = EMPTY_SEARCHES;
      return cachedSnapshot;
    }
    const parsed = JSON.parse(raw);
    cachedSnapshot = Array.isArray(parsed)
      ? parsed
          .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
          .map((item) => item.trim())
          .slice(0, MAX_RECENT_SEARCHES)
      : EMPTY_SEARCHES;
    return cachedSnapshot;
  } catch {
    return EMPTY_SEARCHES;
  }
}

export function writeRecentSearches(items: readonly string[]): string[] {
  const deduped: string[] = [];
  const seen = new Set<string>();
  for (const raw of items) {
    const clean = raw.trim();
    const key = clean.toLowerCase();
    if (!clean || seen.has(key)) continue;
    seen.add(key);
    deduped.push(clean);
    if (deduped.length >= MAX_RECENT_SEARCHES) break;
  }

  if (typeof window !== "undefined") {
    try {
      const nextRaw = JSON.stringify(deduped);
      cachedRaw = nextRaw;
      cachedSnapshot = deduped;
      window.localStorage.setItem(RECENT_SEARCHES_KEY, nextRaw);
      emitRecentChange();
    } catch {
      // Ignore quota / privacy mode storage errors
    }
  }
  return deduped;
}

export function addRecentSearch(query: string): string[] {
  const clean = query.trim();
  if (!clean) return readRecentSearches();
  return writeRecentSearches([clean, ...readRecentSearches()]);
}

export function clearRecentSearches(): string[] {
  if (typeof window !== "undefined") {
    try {
      cachedRaw = null;
      cachedSnapshot = EMPTY_SEARCHES;
      window.localStorage.removeItem(RECENT_SEARCHES_KEY);
      emitRecentChange();
    } catch {
      // Ignore storage errors
    }
  }
  return [];
}
