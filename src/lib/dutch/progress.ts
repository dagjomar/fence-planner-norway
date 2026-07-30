/**
 * Fremgang og tilstand: hva er lært, hvor godt sitter det, og er du i rute mot
 * avreisedatoen.
 *
 * Alt her er rene funksjoner over lagret tilstand, slik at de kan testes uten
 * nettleser. Persistering ligger i `storage.ts`.
 */

import type { CardState } from "./scheduler";
import { daysBetween } from "./scheduler";

export interface DayLog {
  /** YYYY-MM-DD */
  date: string;
  reviews: number;
  newCards: number;
  seconds: number;
  /** Antall svar gradert som «good» eller «easy». */
  correct: number;
}

export interface Settings {
  newPerDay: number;
  maxReviews: number;
  speechRate: number;
}

export interface ProgressState {
  version: 1;
  startDate: string;
  departureDate: string;
  cards: Record<string, CardState>;
  days: Record<string, DayLog>;
  tasksDone: string[];
  settings: Settings;
}

export const DEFAULT_SETTINGS: Settings = {
  newPerDay: 12,
  maxReviews: 120,
  speechRate: 0.9,
};

/** Intervall i dager før et kort regnes som å sitte godt nok til reisen. */
export const SOLID_INTERVAL_DAYS = 4;

export type Bucket = "nytt" | "laerer" | "kjenner" | "sitter";

export interface BucketCounts {
  nytt: number;
  laerer: number;
  kjenner: number;
  sitter: number;
  total: number;
}

export function isoDate(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function createProgressState(
  departureDate: string,
  now: Date = new Date(),
): ProgressState {
  return {
    version: 1,
    startDate: isoDate(now),
    departureDate,
    cards: {},
    days: {},
    tasksDone: [],
    settings: { ...DEFAULT_SETTINGS },
  };
}

export function bucketOf(state: CardState | undefined): Bucket {
  if (!state || state.stage === "new") return "nytt";
  if (state.stage === "learning" || state.stage === "relearning") return "laerer";
  return state.intervalDays >= SOLID_INTERVAL_DAYS ? "sitter" : "kjenner";
}

export function countBuckets(
  ids: string[],
  cards: Record<string, CardState | undefined>,
): BucketCounts {
  const counts: BucketCounts = {
    nytt: 0,
    laerer: 0,
    kjenner: 0,
    sitter: 0,
    total: ids.length,
  };
  for (const id of ids) counts[bucketOf(cards[id])] += 1;
  return counts;
}

/**
 * Beredskap i prosent: hvor stor andel av kortene som er tilgjengelige når du
 * trenger dem. Kort som «sitter» teller fullt, kort du «kjenner» teller halvt,
 * fordi de fortsatt kan ryke under press.
 */
export function readiness(counts: BucketCounts): number {
  if (counts.total === 0) return 0;
  return Math.round(((counts.sitter + counts.kjenner * 0.5) / counts.total) * 100);
}

/**
 * Antall sammenhengende dager med minst én repetisjon, talt bakover.
 *
 * En dag du ennå ikke har rukket å øve bryter ikke streaken – den brytes først
 * når en hel dag har passert ubrukt.
 */
export function computeStreak(
  days: Record<string, DayLog>,
  today: Date = new Date(),
): number {
  let streak = 0;
  const cursor = new Date(today);

  if (!hasActivity(days[isoDate(cursor)])) {
    cursor.setDate(cursor.getDate() - 1);
    if (!hasActivity(days[isoDate(cursor)])) return 0;
  }

  while (hasActivity(days[isoDate(cursor)])) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export function daysUntilDeparture(
  departureDate: string,
  now: Date = new Date(),
): number {
  return daysBetween(now, departureDate);
}

/**
 * Hvilken ukesmodul du er i, avledet av starttidspunktet. Klemmes til 1–5 slik
 * at planen fortsatt gir mening om du starter sent eller henger etter.
 */
export function currentUnit(
  startDate: string,
  now: Date = new Date(),
  totalUnits = 5,
): number {
  const elapsed = daysBetween(startDate, now);
  return Math.min(totalUnits, Math.max(1, Math.floor(elapsed / 7) + 1));
}

/**
 * Anbefalt antall nye kort i dag.
 *
 * De siste tre dagene før avreise introduseres ingen nye kort. Et kort som ses
 * for første gang to dager før avreise rekker ikke å feste seg, og stjeler tid
 * fra repetisjon av det du faktisk kan.
 */
export function newCardAllowance(
  state: ProgressState,
  now: Date = new Date(),
): number {
  const left = daysUntilDeparture(state.departureDate, now);
  if (left >= 0 && left <= 3) return 0;
  const today = state.days[isoDate(now)];
  return Math.max(0, state.settings.newPerDay - (today?.newCards ?? 0));
}

export function logReview(
  state: ProgressState,
  outcome: { isNew: boolean; correct: boolean; seconds: number },
  now: Date = new Date(),
): ProgressState {
  const key = isoDate(now);
  const day = state.days[key] ?? {
    date: key,
    reviews: 0,
    newCards: 0,
    seconds: 0,
    correct: 0,
  };
  return {
    ...state,
    days: {
      ...state.days,
      [key]: {
        ...day,
        reviews: day.reviews + 1,
        newCards: day.newCards + (outcome.isNew ? 1 : 0),
        correct: day.correct + (outcome.correct ? 1 : 0),
        seconds: day.seconds + Math.max(0, Math.round(outcome.seconds)),
      },
    },
  };
}

export interface TrendPoint {
  date: string;
  /** Kort dag/måned-etikett for grafene. */
  label: string;
  reviews: number;
  minutes: number;
}

/** Sammenhengende dagsserie bakover fra i dag, med nulldager utfylt. */
export function activityTrend(
  days: Record<string, DayLog>,
  length = 14,
  today: Date = new Date(),
): TrendPoint[] {
  const points: TrendPoint[] = [];
  for (let offset = length - 1; offset >= 0; offset -= 1) {
    const date = new Date(today);
    date.setDate(date.getDate() - offset);
    const key = isoDate(date);
    const day = days[key];
    points.push({
      date: key,
      label: `${date.getDate()}.${date.getMonth() + 1}`,
      reviews: day?.reviews ?? 0,
      minutes: Math.round(((day?.seconds ?? 0) / 60) * 10) / 10,
    });
  }
  return points;
}

/**
 * Er du i rute? Sammenlikner andelen kort som sitter med hvor stor andel av
 * perioden som er brukt opp.
 */
export function paceStatus(
  counts: BucketCounts,
  state: ProgressState,
  now: Date = new Date(),
): { elapsedShare: number; readyShare: number; status: "foran" | "i rute" | "bakpå" } {
  const total = Math.max(1, daysBetween(state.startDate, state.departureDate));
  const elapsed = Math.min(total, Math.max(0, daysBetween(state.startDate, now)));
  const elapsedShare = elapsed / total;
  const readyShare = readiness(counts) / 100;
  const delta = readyShare - elapsedShare;
  return {
    elapsedShare,
    readyShare,
    status: delta > 0.08 ? "foran" : delta < -0.12 ? "bakpå" : "i rute",
  };
}

function hasActivity(day: DayLog | undefined): boolean {
  return (day?.reviews ?? 0) > 0;
}
