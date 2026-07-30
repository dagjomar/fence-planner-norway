import { describe, it, expect } from "vitest";
import {
  buildQueue,
  createCardState,
  daysBetween,
  EASY_GRADUATING_INTERVAL_DAYS,
  GRADUATING_INTERVAL_DAYS,
  isDue,
  LEARNING_STEPS_MINUTES,
  MAX_EASE,
  MAX_INTERVAL_DAYS,
  maxIntervalDays,
  MIN_EASE,
  review,
  type CardState,
} from "@/lib/dutch/scheduler";

const NOW = new Date("2026-08-01T09:00:00Z");

function minutesFrom(now: Date, iso: string): number {
  return Math.round((new Date(iso).getTime() - now.getTime()) / 60_000);
}

function daysFrom(now: Date, iso: string): number {
  return Math.round((new Date(iso).getTime() - now.getTime()) / 86_400_000);
}

function reviewCard(overrides: Partial<CardState> = {}): CardState {
  return {
    ...createCardState("x", NOW),
    stage: "review",
    reps: 3,
    intervalDays: 10,
    ...overrides,
  };
}

describe("daysBetween", () => {
  it("teller kalenderdøgn mellom datostrenger", () => {
    expect(daysBetween("2026-08-01", "2026-08-08")).toBe(7);
    expect(daysBetween("2026-08-08", "2026-08-01")).toBe(-7);
    expect(daysBetween("2026-08-01", "2026-08-01")).toBe(0);
  });

  it("ignorerer klokkeslett", () => {
    const morning = new Date("2026-08-01T06:00:00");
    const evening = new Date("2026-08-02T23:30:00");
    expect(daysBetween(morning, evening)).toBe(1);
  });
});

describe("maxIntervalDays", () => {
  it("lar hvert kort dukke opp minst én gang før avreise", () => {
    expect(maxIntervalDays(NOW, "2026-08-11")).toBe(9);
    expect(maxIntervalDays(NOW, "2026-08-03")).toBe(1);
  });

  it("bunner ut på én dag i stedet for null", () => {
    expect(maxIntervalDays(NOW, "2026-08-02")).toBe(1);
  });

  it("slipper taket når reisen har startet", () => {
    expect(maxIntervalDays(NOW, "2026-08-01")).toBe(MAX_INTERVAL_DAYS);
    expect(maxIntervalDays(NOW, "2026-07-25")).toBe(MAX_INTERVAL_DAYS);
  });

  it("gir fritt spillerom uten avreisedato", () => {
    expect(maxIntervalDays(NOW, null)).toBe(MAX_INTERVAL_DAYS);
    expect(maxIntervalDays(NOW)).toBe(MAX_INTERVAL_DAYS);
  });
});

describe("review – læringsfasen", () => {
  it("flytter nytt kort til neste læringssteg ved «good»", () => {
    const next = review(createCardState("a", NOW), "good", { now: NOW });
    expect(next.stage).toBe("learning");
    expect(next.step).toBe(1);
    expect(minutesFrom(NOW, next.due)).toBe(LEARNING_STEPS_MINUTES[1]);
    expect(next.reps).toBe(0);
  });

  it("uteksaminerer etter siste læringssteg", () => {
    const first = review(createCardState("a", NOW), "good", { now: NOW });
    const graduated = review(first, "good", { now: NOW });
    expect(graduated.stage).toBe("review");
    expect(graduated.intervalDays).toBe(GRADUATING_INTERVAL_DAYS);
    expect(graduated.reps).toBe(1);
    expect(daysFrom(NOW, graduated.due)).toBe(GRADUATING_INTERVAL_DAYS);
  });

  it("hopper rett til repetisjon ved «easy»", () => {
    const next = review(createCardState("a", NOW), "easy", { now: NOW });
    expect(next.stage).toBe("review");
    expect(next.intervalDays).toBe(EASY_GRADUATING_INTERVAL_DAYS);
  });

  it("sender kortet tilbake til første steg ved «again»", () => {
    const advanced = review(createCardState("a", NOW), "good", { now: NOW });
    const reset = review(advanced, "again", { now: NOW });
    expect(reset.stage).toBe("learning");
    expect(reset.step).toBe(0);
    expect(minutesFrom(NOW, reset.due)).toBe(LEARNING_STEPS_MINUTES[0]);
  });

  it("blir stående på samme steg ved «hard»", () => {
    const advanced = review(createCardState("a", NOW), "good", { now: NOW });
    const held = review(advanced, "hard", { now: NOW });
    expect(held.step).toBe(advanced.step);
    expect(minutesFrom(NOW, held.due)).toBe(LEARNING_STEPS_MINUTES[advanced.step]);
  });
});

describe("review – repetisjonsfasen", () => {
  it("multipliserer intervallet med ease ved «good»", () => {
    const next = review(reviewCard({ ease: 2.5, intervalDays: 10 }), "good", {
      now: NOW,
    });
    expect(next.intervalDays).toBe(25);
    expect(next.ease).toBe(2.5);
    expect(next.reps).toBe(4);
  });

  it("vokser saktere ved «hard» og senker ease", () => {
    const next = review(reviewCard({ ease: 2.5, intervalDays: 10 }), "hard", {
      now: NOW,
    });
    expect(next.intervalDays).toBe(12);
    expect(next.ease).toBeCloseTo(2.35, 5);
  });

  it("gir bonus ved «easy»", () => {
    const next = review(reviewCard({ ease: 2.5, intervalDays: 10 }), "easy", {
      now: NOW,
    });
    expect(next.ease).toBeCloseTo(2.65, 5);
    // Den økte ease-verdien brukes med én gang: 10 * 2.65 * 1.3.
    expect(next.intervalDays).toBe(34);
  });

  it("lar alltid intervallet vokse, også på korte intervaller", () => {
    const next = review(reviewCard({ ease: 1.3, intervalDays: 1 }), "good", {
      now: NOW,
    });
    expect(next.intervalDays).toBeGreaterThan(1);
  });

  it("sender glemte kort til relæring og halverer intervallet", () => {
    const next = review(reviewCard({ ease: 2.5, intervalDays: 20 }), "again", {
      now: NOW,
    });
    expect(next.stage).toBe("relearning");
    expect(next.lapses).toBe(1);
    expect(next.intervalDays).toBe(10);
    expect(next.ease).toBeCloseTo(2.3, 5);
    expect(minutesFrom(NOW, next.due)).toBe(10);
  });

  it("henter relærte kort tilbake til repetisjon", () => {
    const lapsed = review(reviewCard({ intervalDays: 20 }), "again", { now: NOW });
    const recovered = review(lapsed, "good", { now: NOW });
    expect(recovered.stage).toBe("review");
    expect(recovered.intervalDays).toBe(10);
    expect(daysFrom(NOW, recovered.due)).toBe(10);
  });

  it("holder ease innenfor grensene", () => {
    let card = reviewCard({ ease: MIN_EASE });
    for (let i = 0; i < 5; i += 1) card = review(card, "again", { now: NOW });
    expect(card.ease).toBe(MIN_EASE);

    let easy = reviewCard({ ease: MAX_EASE });
    for (let i = 0; i < 5; i += 1) easy = review(easy, "easy", { now: NOW });
    expect(easy.ease).toBe(MAX_EASE);
  });
});

describe("review – fristbevissthet", () => {
  it("kapper intervaller som ville strukket seg forbi avreise", () => {
    const next = review(reviewCard({ ease: 2.5, intervalDays: 10 }), "good", {
      now: NOW,
      departureDate: "2026-08-13",
    });
    // Uten tak ville dette blitt 25 dager, altså etter avreise.
    expect(next.intervalDays).toBe(11);
    expect(daysFrom(NOW, next.due)).toBe(11);
  });

  it("sikrer at hvert kort ses igjen før avreise", () => {
    const departureDate = "2026-08-06";
    let card = reviewCard({ ease: 2.8, intervalDays: 30 });
    for (let i = 0; i < 3; i += 1) {
      card = review(card, "easy", { now: NOW, departureDate });
      expect(daysFrom(NOW, card.due)).toBeLessThan(daysBetween(NOW, departureDate));
    }
  });

  it("går tilbake til lange intervaller etter avreise", () => {
    const next = review(reviewCard({ ease: 2.5, intervalDays: 10 }), "good", {
      now: NOW,
      departureDate: "2026-07-20",
    });
    expect(next.intervalDays).toBe(25);
  });
});

describe("isDue", () => {
  it("regner kort som forfalt når tidspunktet er passert", () => {
    const card = createCardState("a", new Date("2026-08-01T08:00:00Z"));
    expect(isDue(card, NOW)).toBe(true);
  });

  it("regner framtidige kort som ikke forfalt", () => {
    const card = reviewCard({ due: "2026-08-05T09:00:00Z" });
    expect(isDue(card, NOW)).toBe(false);
  });
});

describe("buildQueue", () => {
  const states: Record<string, CardState> = {
    forfalt: reviewCard({ id: "forfalt", due: "2026-07-30T09:00:00Z" }),
    mestForfalt: reviewCard({ id: "mestForfalt", due: "2026-07-25T09:00:00Z" }),
    framtidig: reviewCard({ id: "framtidig", due: "2026-08-20T09:00:00Z" }),
    ubrukt: createCardState("ubrukt", NOW),
  };

  it("legger de mest forfalte kortene først", () => {
    const queue = buildQueue({
      order: ["forfalt", "mestForfalt", "framtidig"],
      states,
      newAllowance: 0,
      now: NOW,
    });
    expect(queue).toEqual(["mestForfalt", "forfalt"]);
  });

  it("legger nye kort bakerst så repetisjon aldri skvises ut", () => {
    const queue = buildQueue({
      order: ["ubrukt", "forfalt", "ukjent"],
      states,
      newAllowance: 5,
      now: NOW,
    });
    expect(queue).toEqual(["forfalt", "ubrukt", "ukjent"]);
  });

  it("respekterer dagens kvote for nye kort", () => {
    const queue = buildQueue({
      order: ["ubrukt", "ukjent", "enda-en"],
      states,
      newAllowance: 2,
      now: NOW,
    });
    expect(queue).toEqual(["ubrukt", "ukjent"]);
  });

  it("respekterer taket på antall repetisjoner", () => {
    const queue = buildQueue({
      order: ["forfalt", "mestForfalt"],
      states,
      newAllowance: 0,
      maxReviews: 1,
      now: NOW,
    });
    expect(queue).toEqual(["mestForfalt"]);
  });

  it("gir tom kø når ingenting forfaller og kvoten er brukt opp", () => {
    const queue = buildQueue({
      order: ["framtidig"],
      states,
      newAllowance: 0,
      now: NOW,
    });
    expect(queue).toEqual([]);
  });
});
