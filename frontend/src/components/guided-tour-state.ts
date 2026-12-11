export const TOUR_STORAGE_KEY = "trustdti.tour.v1";
export const TOUR_START_EVENT = "trustdti:tour:start";

export type TourStatus = "in_progress" | "completed" | "dismissed";

export type TourState = {
  status: TourStatus;
  step: number;
};

export type TourStorage = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
};

export type TourStartDetail = {
  resume?: boolean;
};

export function getTourStorage(): TourStorage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function parseTourState(raw: string | null): TourState | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<TourState> | null;
    if (!parsed || typeof parsed !== "object") return null;
    if (
      parsed.status !== "in_progress" &&
      parsed.status !== "completed" &&
      parsed.status !== "dismissed"
    ) {
      return null;
    }
    if (
      typeof parsed.step !== "number" ||
      !Number.isInteger(parsed.step) ||
      parsed.step < 0
    ) {
      return null;
    }
    return { status: parsed.status, step: parsed.step };
  } catch {
    return null;
  }
}

export function readTourState(storage = getTourStorage()): TourState | null {
  if (!storage) return null;
  try {
    return parseTourState(storage.getItem(TOUR_STORAGE_KEY));
  } catch {
    return null;
  }
}

export function writeTourState(
  state: TourState,
  storage = getTourStorage(),
): void {
  if (!storage) return;
  try {
    storage.setItem(TOUR_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // A blocked or full storage must never block the page.
  }
}

export function resumeTourStep(
  saved: TourState | null,
  resume: boolean,
): number {
  return resume && saved?.status === "in_progress" ? saved.step : 0;
}
