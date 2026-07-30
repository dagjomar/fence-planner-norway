import { describe, it, expect } from "vitest";
import {
  activityTrend,
  bucketOf,
  computeStreak,
  countBuckets,
  createProgressState,
  currentUnit,
  daysUntilDeparture,
  isoDate,
  logReview,
  newCardAllowance,
  paceStatus,
  readiness,
  type DayLog,
} from "@/lib/dutch/progress";
import { createCardState, type CardState } from "@/lib/dutch/scheduler";
import { defaultDepartureDate, importProgress } from "@/lib/dutch/storage";

const NOW = new Date("2026-08-01T09:00:00");

function dayKey(offsetDays: number, from: Date = NOW): string {
  const date = new Date(from);
  date.setDate(date.getDate() - offsetDays);
  return isoDate(date);
}

function days(entries: Record<string, Partial<DayLog>>): Record<string, DayLog> {
  return Object.fromEntries(
    Object.entries(entries).map(([date, value]) => [
      date,
      { date, reviews: 0, newCards: 0, seconds: 0, correct: 0, ...value },
    ]),
  );
}

function card(overrides: Partial<CardState>): CardState {
  return { ...createCardState("x", NOW), ...overrides };
}

describe("bucketOf", () => {
  it("regner kort uten tilstand som nye", () => {
    expect(bucketOf(undefined)).toBe("nytt");
    expect(bucketOf(card({ stage: "new" }))).toBe("nytt");
  });

  it("samler læring og relæring i samme bøtte", () => {
    expect(bucketOf(card({ stage: "learning" }))).toBe("laerer");
    expect(bucketOf(card({ stage: "relearning" }))).toBe("laerer");
  });

  it("skiller ferske og solide repetisjonskort på intervallengde", () => {
    expect(bucketOf(card({ stage: "review", intervalDays: 2 }))).toBe("kjenner");
    expect(bucketOf(card({ stage: "review", intervalDays: 4 }))).toBe("sitter");
  });
});

describe("countBuckets og readiness", () => {
  const cards = {
    a: card({ stage: "review", intervalDays: 9 }),
    b: card({ stage: "review", intervalDays: 9 }),
    c: card({ stage: "review", intervalDays: 1 }),
    d: card({ stage: "learning" }),
  };

  it("teller hvert kort i én bøtte", () => {
    const counts = countBuckets(["a", "b", "c", "d", "e"], cards);
    expect(counts).toEqual({ nytt: 1, laerer: 1, kjenner: 1, sitter: 2, total: 5 });
  });

  it("lar solide kort telle fullt og ferske halvt", () => {
    const counts = countBuckets(["a", "b", "c", "d"], cards);
    expect(readiness(counts)).toBe(63);
  });

  it("gir null beredskap for en tom kortstokk", () => {
    expect(readiness(countBuckets([], cards))).toBe(0);
  });
});

describe("computeStreak", () => {
  it("teller sammenhengende dager bakover fra i dag", () => {
    const streak = computeStreak(
      days({
        [dayKey(0)]: { reviews: 20 },
        [dayKey(1)]: { reviews: 15 },
        [dayKey(2)]: { reviews: 30 },
      }),
      NOW,
    );
    expect(streak).toBe(3);
  });

  it("stopper ved første dag uten aktivitet", () => {
    const streak = computeStreak(
      days({
        [dayKey(0)]: { reviews: 20 },
        [dayKey(2)]: { reviews: 30 },
      }),
      NOW,
    );
    expect(streak).toBe(1);
  });

  it("beholder streaken før dagens økt er gjort", () => {
    const streak = computeStreak(
      days({
        [dayKey(1)]: { reviews: 15 },
        [dayKey(2)]: { reviews: 30 },
      }),
      NOW,
    );
    expect(streak).toBe(2);
  });

  it("nullstilles når både i dag og i går er tomme", () => {
    expect(computeStreak(days({ [dayKey(2)]: { reviews: 30 } }), NOW)).toBe(0);
    expect(computeStreak({}, NOW)).toBe(0);
  });

  it("teller ikke dager der du bare åpnet appen", () => {
    expect(computeStreak(days({ [dayKey(0)]: { seconds: 300 } }), NOW)).toBe(0);
  });
});

describe("newCardAllowance", () => {
  it("trekker fra kortene du allerede har tatt i dag", () => {
    const state = createProgressState("2026-09-05", NOW);
    state.days = days({ [dayKey(0)]: { newCards: 5 } });
    expect(newCardAllowance(state, NOW)).toBe(state.settings.newPerDay - 5);
  });

  it("stopper nye kort de siste tre dagene før avreise", () => {
    expect(newCardAllowance(createProgressState("2026-08-03", NOW), NOW)).toBe(0);
    expect(newCardAllowance(createProgressState("2026-08-04", NOW), NOW)).toBe(0);
  });

  it("slipper nye kort til igjen etter avreise", () => {
    const state = createProgressState("2026-07-20", NOW);
    expect(newCardAllowance(state, NOW)).toBe(state.settings.newPerDay);
  });

  it("går aldri i minus", () => {
    const state = createProgressState("2026-09-05", NOW);
    state.days = days({ [dayKey(0)]: { newCards: 999 } });
    expect(newCardAllowance(state, NOW)).toBe(0);
  });
});

describe("currentUnit", () => {
  it("går videre én modul per uke", () => {
    expect(currentUnit("2026-08-01", NOW)).toBe(1);
    expect(currentUnit("2026-07-26", NOW)).toBe(1);
    expect(currentUnit("2026-07-25", NOW)).toBe(2);
    expect(currentUnit("2026-07-04", NOW)).toBe(5);
  });

  it("klemmes til gyldig område", () => {
    expect(currentUnit("2026-05-01", NOW)).toBe(5);
    expect(currentUnit("2026-09-01", NOW)).toBe(1);
  });
});

describe("logReview", () => {
  it("oppretter dagens logg ved første repetisjon", () => {
    const state = logReview(
      createProgressState("2026-09-05", NOW),
      { isNew: true, correct: true, seconds: 4.6 },
      NOW,
    );
    expect(state.days[dayKey(0)]).toEqual({
      date: dayKey(0),
      reviews: 1,
      newCards: 1,
      correct: 1,
      seconds: 5,
    });
  });

  it("akkumulerer gjennom økten", () => {
    let state = createProgressState("2026-09-05", NOW);
    state = logReview(state, { isNew: true, correct: true, seconds: 3 }, NOW);
    state = logReview(state, { isNew: false, correct: false, seconds: 7 }, NOW);
    expect(state.days[dayKey(0)]).toMatchObject({
      reviews: 2,
      newCards: 1,
      correct: 1,
      seconds: 10,
    });
  });
});

describe("activityTrend", () => {
  it("fyller ut dager uten aktivitet", () => {
    const trend = activityTrend(days({ [dayKey(0)]: { reviews: 12, seconds: 600 } }), 7, NOW);
    expect(trend).toHaveLength(7);
    expect(trend[6]).toMatchObject({ reviews: 12, minutes: 10 });
    expect(trend[0]).toMatchObject({ reviews: 0, minutes: 0 });
  });

  it("går kronologisk fra eldst til nyest", () => {
    const trend = activityTrend({}, 3, NOW);
    expect(trend.map((p) => p.date)).toEqual([dayKey(2), dayKey(1), dayKey(0)]);
  });
});

describe("paceStatus", () => {
  const state = { ...createProgressState("2026-08-15", NOW), startDate: "2026-07-25" };
  const counts = (sitter: number, total: number) => ({
    nytt: total - sitter,
    laerer: 0,
    kjenner: 0,
    sitter,
    total,
  });

  it("melder «bakpå» når beredskapen henger etter tiden", () => {
    expect(paceStatus(counts(5, 100), state, NOW).status).toBe("bakpå");
  });

  it("melder «i rute» når beredskapen følger tiden", () => {
    expect(paceStatus(counts(35, 100), state, NOW).status).toBe("i rute");
  });

  it("melder «foran» når du ligger godt an", () => {
    expect(paceStatus(counts(80, 100), state, NOW).status).toBe("foran");
  });
});

describe("daysUntilDeparture", () => {
  it("teller hele døgn fram til avreise", () => {
    expect(daysUntilDeparture("2026-09-05", NOW)).toBe(35);
    expect(daysUntilDeparture("2026-08-01", NOW)).toBe(0);
    expect(daysUntilDeparture("2026-07-30", NOW)).toBe(-2);
  });
});

describe("defaultDepartureDate", () => {
  it("står fem uker fram, som opplegget er bygget for", () => {
    expect(defaultDepartureDate(NOW)).toBe("2026-09-05");
  });
});

describe("importProgress", () => {
  it("avviser noe som ikke er JSON", () => {
    const result = importProgress("{ikke json", NOW);
    expect(result.ok).toBe(false);
  });

  it("avviser JSON uten fremgangsfelter", () => {
    const result = importProgress(JSON.stringify({ hei: true }), NOW);
    expect(result.ok).toBe(false);
  });

  it("fyller ut manglende felter i en ufullstendig fil", () => {
    const result = importProgress(
      JSON.stringify({ departureDate: "2026-09-05", cards: {} }),
      NOW,
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.state.departureDate).toBe("2026-09-05");
    expect(result.state.tasksDone).toEqual([]);
    expect(result.state.settings.newPerDay).toBeGreaterThan(0);
  });
});
