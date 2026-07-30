/**
 * Fristbevisst planlegger for spredt repetisjon.
 *
 * SM-2 med Anki-liknende læringssteg, utvidet med ett tillegg som betyr mer enn
 * algoritmevalget i seg selv: intervaller kappes slik at ingen repetisjon havner
 * etter avreisedatoen. Både SM-2 og FSRS optimaliserer for varig hukommelse med
 * åpen tidshorisont. Med fast frist er «husker jeg dette på dag X» det riktige
 * målet, og et 21-dagers intervall 12 dager før avreise gjør kortet utilgjengelig
 * nettopp i perioden det gjaldt.
 */

export type Grade = "again" | "hard" | "good" | "easy";

export type Stage = "new" | "learning" | "review" | "relearning";

export interface CardState {
  id: string;
  stage: Stage;
  /** Posisjon i lærings-/relæringsstegene. */
  step: number;
  /** Antall vellykkede repetisjoner totalt. */
  reps: number;
  /** Antall ganger kortet er glemt etter å ha vært i repetisjon. */
  lapses: number;
  /** Sist planlagte intervall i dager. 0 så lenge kortet er i læring. */
  intervalDays: number;
  ease: number;
  /** ISO-tidsstempel for neste repetisjon. */
  due: string;
  lastReviewed: string | null;
}

export interface ScheduleOptions {
  /** ISO-dato (YYYY-MM-DD). Intervaller strekker seg aldri forbi denne. */
  departureDate?: string | null;
  now?: Date;
}

export const LEARNING_STEPS_MINUTES = [1, 10];
export const RELEARNING_STEPS_MINUTES = [10];
export const GRADUATING_INTERVAL_DAYS = 1;
export const EASY_GRADUATING_INTERVAL_DAYS = 4;
export const INITIAL_EASE = 2.5;
export const MIN_EASE = 1.3;
export const MAX_EASE = 2.8;
export const MAX_INTERVAL_DAYS = 365;
/** Andel av intervallet som beholdes når et kort glemmes. */
export const LAPSE_MULTIPLIER = 0.5;

const EASE_DELTA: Record<Grade, number> = {
  again: -0.2,
  hard: -0.15,
  good: 0,
  easy: 0.15,
};

const MINUTE_MS = 60_000;
const DAY_MS = 86_400_000;

export function createCardState(id: string, now: Date = new Date()): CardState {
  return {
    id,
    stage: "new",
    step: 0,
    reps: 0,
    lapses: 0,
    intervalDays: 0,
    ease: INITIAL_EASE,
    due: now.toISOString(),
    lastReviewed: null,
  };
}

/** Kalenderdøgn mellom to datoer, uavhengig av klokkeslett. */
export function daysBetween(from: Date | string, to: Date | string): number {
  const a = startOfDayUtc(from);
  const b = startOfDayUtc(to);
  return Math.round((b - a) / DAY_MS);
}

/**
 * Største tillatte intervall gitt avreisedatoen.
 *
 * Målet er at hvert kort dukker opp minst én gang til før du reiser, så taket er
 * dagene som gjenstår minus én. Etter avreise faller taket bort og planleggeren
 * går tilbake til vanlig langtidsoptimalisering.
 */
export function maxIntervalDays(now: Date, departureDate?: string | null): number {
  if (!departureDate) return MAX_INTERVAL_DAYS;
  const daysLeft = daysBetween(now, departureDate);
  if (daysLeft <= 0) return MAX_INTERVAL_DAYS;
  return Math.max(1, daysLeft - 1);
}

export function review(
  state: CardState,
  grade: Grade,
  options: ScheduleOptions = {},
): CardState {
  const now = options.now ?? new Date();
  const cap = maxIntervalDays(now, options.departureDate);
  const next: CardState = { ...state, lastReviewed: now.toISOString() };

  if (state.stage === "review") {
    next.ease = clampEase(state.ease + EASE_DELTA[grade]);

    if (grade === "again") {
      next.stage = "relearning";
      next.step = 0;
      next.lapses = state.lapses + 1;
      next.intervalDays = clampInterval(
        Math.round(state.intervalDays * LAPSE_MULTIPLIER),
        cap,
      );
      next.due = addMinutes(now, RELEARNING_STEPS_MINUTES[0]);
      return next;
    }

    next.reps = state.reps + 1;
    next.intervalDays = clampInterval(grownInterval(state, grade, next.ease), cap);
    next.due = addDays(now, next.intervalDays);
    return next;
  }

  if (state.stage === "relearning") {
    if (grade === "again") {
      next.step = 0;
      next.due = addMinutes(now, RELEARNING_STEPS_MINUTES[0]);
      return next;
    }
    const step = state.step + 1;
    if (step < RELEARNING_STEPS_MINUTES.length) {
      next.step = step;
      next.due = addMinutes(now, RELEARNING_STEPS_MINUTES[step]);
      return next;
    }
    next.stage = "review";
    next.step = 0;
    next.reps = state.reps + 1;
    next.intervalDays = clampInterval(Math.max(1, state.intervalDays), cap);
    next.due = addDays(now, next.intervalDays);
    return next;
  }

  // new eller learning
  if (grade === "again") {
    next.stage = "learning";
    next.step = 0;
    next.due = addMinutes(now, LEARNING_STEPS_MINUTES[0]);
    return next;
  }

  if (grade === "easy") {
    next.stage = "review";
    next.step = 0;
    next.reps = state.reps + 1;
    next.intervalDays = clampInterval(EASY_GRADUATING_INTERVAL_DAYS, cap);
    next.due = addDays(now, next.intervalDays);
    return next;
  }

  if (grade === "hard") {
    next.stage = "learning";
    next.due = addMinutes(now, LEARNING_STEPS_MINUTES[state.step]);
    return next;
  }

  const step = state.step + 1;
  if (step < LEARNING_STEPS_MINUTES.length) {
    next.stage = "learning";
    next.step = step;
    next.due = addMinutes(now, LEARNING_STEPS_MINUTES[step]);
    return next;
  }

  next.stage = "review";
  next.step = 0;
  next.reps = state.reps + 1;
  next.intervalDays = clampInterval(GRADUATING_INTERVAL_DAYS, cap);
  next.due = addDays(now, next.intervalDays);
  return next;
}

export function isDue(state: CardState, now: Date = new Date()): boolean {
  return new Date(state.due).getTime() <= now.getTime();
}

export interface QueueInput {
  /** Kort-ID-er i ønsket introduksjonsrekkefølge. */
  order: string[];
  states: Record<string, CardState | undefined>;
  /** Hvor mange nye kort som fortsatt kan introduseres i dag. */
  newAllowance: number;
  maxReviews?: number;
  now?: Date;
}

/**
 * Bygger dagens kø: forfalte kort først, mest forfalte øverst, deretter nye kort
 * i kortstokkens rekkefølge. Nye kort kommer sist slik at repetisjon aldri blir
 * skviset ut av nytt stoff – det er repetisjonen som holder deg i rute.
 */
export function buildQueue(input: QueueInput): string[] {
  const now = input.now ?? new Date();
  const maxReviews = input.maxReviews ?? Number.POSITIVE_INFINITY;

  const due: { id: string; due: number }[] = [];
  const fresh: string[] = [];

  for (const id of input.order) {
    const state = input.states[id];
    if (!state || state.stage === "new") {
      fresh.push(id);
      continue;
    }
    const dueAt = new Date(state.due).getTime();
    if (dueAt <= now.getTime()) due.push({ id, due: dueAt });
  }

  due.sort((a, b) => a.due - b.due);

  return [
    ...due.slice(0, maxReviews).map((d) => d.id),
    ...fresh.slice(0, Math.max(0, input.newAllowance)),
  ];
}

function grownInterval(state: CardState, grade: Grade, ease: number): number {
  const base = Math.max(1, state.intervalDays);
  const grown =
    grade === "hard" ? base * 1.2 : grade === "easy" ? base * ease * 1.3 : base * ease;
  // Et intervall skal alltid vokse etter en vellykket repetisjon, ellers kan
  // avrunding låse et kort på samme intervall for alltid.
  return Math.max(base + 1, Math.round(grown));
}

function clampEase(ease: number): number {
  return Math.min(MAX_EASE, Math.max(MIN_EASE, Number(ease.toFixed(4))));
}

function clampInterval(days: number, cap: number): number {
  return Math.min(cap, Math.max(1, days));
}

function addMinutes(now: Date, minutes: number): string {
  return new Date(now.getTime() + minutes * MINUTE_MS).toISOString();
}

function addDays(now: Date, days: number): string {
  return new Date(now.getTime() + days * DAY_MS).toISOString();
}

function startOfDayUtc(value: Date | string): number {
  if (typeof value === "string") {
    // Rene datostrenger (YYYY-MM-DD) tolkes allerede som UTC-midnatt.
    const parsed = new Date(value.length === 10 ? `${value}T00:00:00Z` : value);
    return Date.UTC(
      parsed.getUTCFullYear(),
      parsed.getUTCMonth(),
      parsed.getUTCDate(),
    );
  }
  return Date.UTC(value.getFullYear(), value.getMonth(), value.getDate());
}
