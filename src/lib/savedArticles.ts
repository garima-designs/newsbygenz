export const SAVED_STORAGE_KEY = "khabar:saved";
export const LEGACY_SAVED_STORAGE_KEY = "kbg-saved-articles";
export const SAVED_CHANGE_EVENT = "khabar:saved-change";

const EMPTY_SAVED_IDS: readonly string[] = [];
let cachedSnapshotKey: string | null = null;
let cachedSnapshotIds: readonly string[] = EMPTY_SAVED_IDS;

function normalizeIds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== "string") continue;
    const clean = item.trim();
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    out.push(clean);
  }
  return out.slice(0, 200);
}

/**
 * Reads saved article IDs from `localStorage["khabar:saved"]` and merges legacy
 * `"kbg-saved-articles"` entries once if present.
 */
export function readSavedArticleIds(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const primaryRaw = window.localStorage.getItem(SAVED_STORAGE_KEY);
    const legacyRaw = window.localStorage.getItem(LEGACY_SAVED_STORAGE_KEY);

    if (primaryRaw) {
      return normalizeIds(JSON.parse(primaryRaw));
    }

    if (legacyRaw) {
      const migrated = normalizeIds(JSON.parse(legacyRaw));
      if (migrated.length > 0) {
        window.localStorage.setItem(SAVED_STORAGE_KEY, JSON.stringify(migrated));
      }
      return migrated;
    }

    return [];
  } catch {
    return [];
  }
}

export function writeSavedArticleIds(ids: readonly string[]): string[] {
  const clean = normalizeIds([...ids]);
  if (typeof window === "undefined") return clean;
  try {
    window.localStorage.setItem(SAVED_STORAGE_KEY, JSON.stringify(clean));
    cachedSnapshotKey = null;
    window.dispatchEvent(new Event(SAVED_CHANGE_EVENT));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
  return clean;
}

export function toggleSavedArticleId(articleId: string): { saved: boolean; ids: string[] } {
  const cleanId = articleId.trim();
  const current = readSavedArticleIds();
  if (!cleanId) return { saved: false, ids: current };

  const exists = current.includes(cleanId);
  const next = exists ? current.filter((x) => x !== cleanId) : [cleanId, ...current];
  const persisted = writeSavedArticleIds(next);
  return { saved: !exists, ids: persisted };
}

export function removeSavedArticleId(articleId: string): string[] {
  const cleanId = articleId.trim();
  const next = readSavedArticleIds().filter((x) => x !== cleanId);
  return writeSavedArticleIds(next);
}

export function getSavedArticleIdsSnapshot(): readonly string[] {
  if (typeof window === "undefined") return EMPTY_SAVED_IDS;
  try {
    const raw =
      window.localStorage.getItem(SAVED_STORAGE_KEY) ??
      window.localStorage.getItem(LEGACY_SAVED_STORAGE_KEY) ??
      "";
    if (raw === cachedSnapshotKey) return cachedSnapshotIds;
    cachedSnapshotKey = raw;
    if (!raw) {
      cachedSnapshotIds = EMPTY_SAVED_IDS;
      return cachedSnapshotIds;
    }
    const parsed = normalizeIds(JSON.parse(raw));
    cachedSnapshotIds = parsed.length > 0 ? parsed : EMPTY_SAVED_IDS;
    return cachedSnapshotIds;
  } catch {
    return EMPTY_SAVED_IDS;
  }
}

export function subscribeSavedArticleIds(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = () => {
    cachedSnapshotKey = null;
    callback();
  };
  window.addEventListener("storage", handler);
  window.addEventListener(SAVED_CHANGE_EVENT, handler);
  window.addEventListener("focus", handler);
  return () => {
    window.removeEventListener("storage", handler);
    window.removeEventListener(SAVED_CHANGE_EVENT, handler);
    window.removeEventListener("focus", handler);
  };
}
