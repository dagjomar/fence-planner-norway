import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, it, expect } from "vitest";
import type { Deck, Grammar, Plan, Pronunciation } from "@/lib/dutch/types";

/**
 * Innholdsfilene redigeres for hånd og av AI-skillen `nederlandsk-kortstokk`.
 * Testene her fanger opp feil som ellers først ville dukket opp som et tomt
 * eller rart kort midt i en øvingsøkt.
 */
function readJson<T>(name: string): T {
  const path = resolve(process.cwd(), "public/data/nederlandsk", name);
  return JSON.parse(readFileSync(path, "utf8")) as T;
}

const deck = readJson<Deck>("deck.json");
const plan = readJson<Plan>("plan.json");
const pronunciation = readJson<Pronunciation>("pronunciation.json");
const grammar = readJson<Grammar>("grammar.json");

describe("deck.json", () => {
  it("har et meningsfullt antall kort", () => {
    expect(deck.items.length).toBeGreaterThanOrEqual(250);
  });

  it("har unike id-er", () => {
    const ids = deck.items.map((item) => item.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("har utfylte påkrevde felter", () => {
    for (const item of deck.items) {
      expect(item.nl.trim(), `nl mangler i ${item.id}`).not.toBe("");
      expect(item.no.trim(), `no mangler i ${item.id}`).not.toBe("");
      expect(["phrase", "word", "number", "sign"]).toContain(item.kind);
      expect(["productive", "receptive"]).toContain(item.mode);
    }
  });

  it("plasserer alle kort i en uke som finnes i planen", () => {
    const units = new Set(plan.weeks.map((week) => week.unit));
    for (const item of deck.items) {
      expect(units, `ukjent uke i ${item.id}`).toContain(item.unit);
    }
  });

  it("bruker bare scenarioer som har en norsk etikett", () => {
    for (const item of deck.items) {
      expect(
        plan.scenarioLabels[item.scenario],
        `mangler etikett for «${item.scenario}» (${item.id})`,
      ).toBeTruthy();
    }
  });

  it("har ingen duplikate nederlandske oppslag", () => {
    const seen = new Map<string, string>();
    for (const item of deck.items) {
      const key = item.nl.toLowerCase();
      expect(seen.has(key), `«${item.nl}» finnes både i ${seen.get(key)} og ${item.id}`).toBe(
        false,
      );
      seen.set(key, item.id);
    }
  });

  it("dekker minst 250 fraser brukeren skal kunne produsere", () => {
    const productive = deck.items.filter((item) => item.mode === "productive");
    expect(productive.length).toBeGreaterThanOrEqual(250);
  });

  it("merker skilt som noe man bare skal gjenkjenne", () => {
    for (const item of deck.items.filter((entry) => entry.kind === "sign")) {
      expect(item.mode, `${item.id} er et skilt og bør være receptive`).toBe("receptive");
    }
  });

  it("bruker bare gyldige artikler", () => {
    for (const item of deck.items) {
      if (item.article) expect(["de", "het"]).toContain(item.article);
    }
  });
});

describe("plan.json", () => {
  it("dekker fem uker i rekkefølge", () => {
    expect(plan.weeks.map((week) => week.unit)).toEqual([1, 2, 3, 4, 5]);
  });

  it("har unike oppgave-id-er på tvers av alle uker", () => {
    const ids = plan.weeks.flatMap((week) => week.tasks.map((task) => task.id));
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("viser til lyder som finnes i uttalefilen", () => {
    const sounds = new Set(pronunciation.sounds.map((sound) => sound.id));
    for (const week of plan.weeks) {
      for (const id of week.sounds) {
        expect(sounds, `uke ${week.unit} viser til ukjent lyd «${id}»`).toContain(id);
      }
    }
  });

  it("har minst én ufravikelig blokk i dagsrutinen", () => {
    expect(plan.dailyRoutine.some((block) => block.required)).toBe(true);
  });

  it("holder dagsrutinen innenfor 45 minutter", () => {
    const total = plan.dailyRoutine.reduce((sum, block) => sum + block.minutes, 0);
    expect(total).toBeLessThanOrEqual(45);
  });
});

describe("pronunciation.json", () => {
  it("prioriterer ui, g og ij høyest", () => {
    const high = pronunciation.sounds
      .filter((sound) => sound.priority === "høy")
      .map((sound) => sound.id);
    expect(high).toEqual(expect.arrayContaining(["g", "ui", "ij"]));
  });

  it("nedprioriterer eu og uu, som norsk allerede dekker", () => {
    const frontRounded = pronunciation.sounds.find((sound) => sound.id === "eu-uu");
    expect(frontRounded?.priority).toBe("lav");
  });

  it("gir hver lyd øveord og en tungekrøll", () => {
    for (const sound of pronunciation.sounds) {
      expect(sound.words.length, `${sound.id} mangler øveord`).toBeGreaterThanOrEqual(4);
      expect(sound.tongueTwister.nl.trim()).not.toBe("");
      expect(sound.norwegianTip.trim()).not.toBe("");
    }
  });
});

describe("grammar.json", () => {
  it("holder seg til åtte mønstre", () => {
    expect(grammar.patterns).toHaveLength(8);
    expect(grammar.patterns.map((pattern) => pattern.id)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it("bygger alltid en bro fra norsk", () => {
    for (const pattern of grammar.patterns) {
      expect(pattern.norwegianBridge.trim(), `mønster ${pattern.id}`).not.toBe("");
      expect(pattern.examples.length).toBeGreaterThanOrEqual(2);
    }
  });

  it("introduseres i en uke som finnes i planen", () => {
    const units = new Set(plan.weeks.map((week) => week.unit));
    for (const pattern of grammar.patterns) {
      expect(units).toContain(pattern.unit);
    }
  });
});
