export const RECENT_DISEASE_SEARCHES_KEY = "trustdti.disease.recent.v1";
export const MAX_RECENT_DISEASE_SEARCHES = 5;

type SearchStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function defaultStorage(): SearchStorage | null {
  if (typeof window === "undefined") {
    return null;
  }
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function readRecentDiseaseSearches(
  storage: SearchStorage | null = defaultStorage(),
): string[] {
  if (!storage) {
    return [];
  }
  try {
    const parsed: unknown = JSON.parse(
      storage.getItem(RECENT_DISEASE_SEARCHES_KEY) ?? "[]",
    );
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed
      .filter((item): item is string => typeof item === "string")
      .map((item) => item.trim())
      .filter(Boolean)
      .slice(0, MAX_RECENT_DISEASE_SEARCHES);
  } catch {
    return [];
  }
}

export function rememberDiseaseSearch(
  query: string,
  storage: SearchStorage | null = defaultStorage(),
): string[] {
  const value = query.trim();
  const recent = readRecentDiseaseSearches(storage);
  if (!value) {
    return recent;
  }
  const next = [
    value,
    ...recent.filter((item) => item.toLowerCase() !== value.toLowerCase()),
  ].slice(0, MAX_RECENT_DISEASE_SEARCHES);
  if (storage) {
    try {
      storage.setItem(RECENT_DISEASE_SEARCHES_KEY, JSON.stringify(next));
    } catch {
      return next;
    }
  }
  return next;
}

export function clearRecentDiseaseSearches(
  storage: SearchStorage | null = defaultStorage(),
): string[] {
  if (storage) {
    try {
      storage.removeItem(RECENT_DISEASE_SEARCHES_KEY);
    } catch {
      return [];
    }
  }
  return [];
}
