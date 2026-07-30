import { createProgressState, DEFAULT_SETTINGS, type ProgressState } from "./progress";

const STORAGE_KEY = "nederlandsk.progress.v1";

/**
 * Standard avreisedato hvis ingenting er satt: fem uker fram i tid, som er
 * horisonten hele opplegget er bygget for. Kan endres i appen.
 */
export function defaultDepartureDate(now: Date = new Date()): string {
  const date = new Date(now);
  date.setDate(date.getDate() + 35);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function loadProgress(now: Date = new Date()): ProgressState {
  const fallback = createProgressState(defaultDepartureDate(now), now);
  if (typeof window === "undefined") return fallback;

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    return normalise(JSON.parse(raw) as Partial<ProgressState>, fallback);
  } catch {
    return fallback;
  }
}

export function saveProgress(state: ProgressState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Full eller utilgjengelig lagring skal ikke krasje en øvingsøkt.
  }
}

export function clearProgress(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignoreres bevisst.
  }
}

export function exportProgress(state: ProgressState): string {
  return JSON.stringify(state, null, 2);
}

export function importProgress(
  text: string,
  now: Date = new Date(),
): { ok: true; state: ProgressState } | { ok: false; error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, error: "Filen er ikke gyldig JSON." };
  }
  if (!parsed || typeof parsed !== "object") {
    return { ok: false, error: "Filen inneholder ikke et objekt." };
  }
  const candidate = parsed as Partial<ProgressState>;
  if (!candidate.departureDate || typeof candidate.cards !== "object") {
    return { ok: false, error: "Filen ser ikke ut som en fremgangsfil." };
  }
  return {
    ok: true,
    state: normalise(candidate, createProgressState(defaultDepartureDate(now), now)),
  };
}

/**
 * Fyller ut manglende felter fra en eldre eller delvis fil, slik at en
 * ufullstendig lagring degraderer til standardverdier i stedet for å krasje.
 */
function normalise(
  candidate: Partial<ProgressState>,
  fallback: ProgressState,
): ProgressState {
  return {
    version: 1,
    startDate: candidate.startDate ?? fallback.startDate,
    departureDate: candidate.departureDate ?? fallback.departureDate,
    cards: candidate.cards ?? {},
    days: candidate.days ?? {},
    tasksDone: Array.isArray(candidate.tasksDone) ? candidate.tasksDone : [],
    settings: { ...DEFAULT_SETTINGS, ...(candidate.settings ?? {}) },
  };
}
