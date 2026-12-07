import { describe, expect, it } from "vitest";

import {
  TOUR_STORAGE_KEY,
  parseTourState,
  readTourState,
  resumeTourStep,
  writeTourState,
  type TourStorage,
} from "./guided-tour-state";

function memoryStorage(seed?: string): TourStorage & { value: string | null } {
  const store = {
    value: seed ?? null,
    getItem(key: string) {
      return key === TOUR_STORAGE_KEY ? store.value : null;
    },
    setItem(key: string, value: string) {
      if (key === TOUR_STORAGE_KEY) store.value = value;
    },
  };
  return store;
}

describe("guided tour state", () => {
  it("accepts only valid persisted states", () => {
    expect(parseTourState(null)).toBeNull();
    expect(parseTourState("not json")).toBeNull();
    expect(parseTourState('{"status":"completed","step":2}')).toEqual({
      status: "completed",
      step: 2,
    });
    expect(parseTourState('{"status":"paused","step":2}')).toBeNull();
    expect(parseTourState('{"status":"in_progress","step":-1}')).toBeNull();
    expect(parseTourState('{"status":"in_progress","step":1.5}')).toBeNull();
    expect(parseTourState('{"status":"in_progress"}')).toBeNull();
  });

  it("reads and writes without throwing on blocked storage", () => {
    const storage = memoryStorage();
    writeTourState({ status: "in_progress", step: 3 }, storage);
    expect(storage.value).toBe('{"status":"in_progress","step":3}');
    expect(readTourState(storage)).toEqual({ status: "in_progress", step: 3 });

    const blocked: TourStorage = {
      getItem() {
        throw new Error("blocked");
      },
      setItem() {
        throw new Error("blocked");
      },
    };
    expect(readTourState(blocked)).toBeNull();
    expect(() =>
      writeTourState({ status: "dismissed", step: 0 }, blocked),
    ).not.toThrow();
  });

  it("resumes only an unfinished tour", () => {
    expect(resumeTourStep({ status: "in_progress", step: 4 }, true)).toBe(4);
    expect(resumeTourStep({ status: "in_progress", step: 4 }, false)).toBe(0);
    expect(resumeTourStep({ status: "dismissed", step: 4 }, true)).toBe(0);
    expect(resumeTourStep({ status: "completed", step: 4 }, true)).toBe(0);
    expect(resumeTourStep(null, true)).toBe(0);
  });
});
