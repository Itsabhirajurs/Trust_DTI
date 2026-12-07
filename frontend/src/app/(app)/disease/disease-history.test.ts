import { describe, expect, it } from "vitest";

import {
  clearRecentDiseaseSearches,
  MAX_RECENT_DISEASE_SEARCHES,
  readRecentDiseaseSearches,
  RECENT_DISEASE_SEARCHES_KEY,
  rememberDiseaseSearch,
} from "./disease-history";

function memoryStorage(initial?: string) {
  const values = new Map<string, string>();
  if (initial !== undefined) {
    values.set(RECENT_DISEASE_SEARCHES_KEY, initial);
  }
  return {
    getItem(key: string) {
      return values.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      values.set(key, value);
    },
    removeItem(key: string) {
      values.delete(key);
    },
  };
}

describe("disease search history", () => {
  it("returns an empty list when storage is unavailable or malformed", () => {
    expect(readRecentDiseaseSearches(null)).toEqual([]);
    expect(readRecentDiseaseSearches(memoryStorage("{not json"))).toEqual([]);
    expect(readRecentDiseaseSearches(memoryStorage('{"query":"x"}'))).toEqual(
      [],
    );
  });

  it("ignores empty values and keeps trimmed strings", () => {
    expect(
      readRecentDiseaseSearches(
        memoryStorage(JSON.stringify(["  breast cancer  ", "", 42, null])),
      ),
    ).toEqual(["breast cancer"]);
  });

  it("moves repeats to the front and caps the history", () => {
    const storage = memoryStorage();
    for (let index = 0; index < MAX_RECENT_DISEASE_SEARCHES + 2; index += 1) {
      rememberDiseaseSearch(`query ${index}`, storage);
    }
    const recent = rememberDiseaseSearch("  QUERY 2  ", storage);

    expect(recent).toHaveLength(MAX_RECENT_DISEASE_SEARCHES);
    expect(recent[0]).toBe("QUERY 2");
    expect(recent.filter((item) => item.toLowerCase() === "query 2")).toHaveLength(
      1,
    );
    expect(recent).not.toContain("query 0");
  });

  it("clears stored history", () => {
    const storage = memoryStorage();
    rememberDiseaseSearch("breast cancer", storage);

    expect(clearRecentDiseaseSearches(storage)).toEqual([]);
    expect(readRecentDiseaseSearches(storage)).toEqual([]);
  });
});
