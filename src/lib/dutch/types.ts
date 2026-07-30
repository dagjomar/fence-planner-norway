export type ItemKind = "phrase" | "word" | "number" | "sign";
export type ItemMode = "productive" | "receptive";

export interface DeckItem {
  id: string;
  nl: string;
  no: string;
  unit: number;
  scenario: string;
  kind: ItemKind;
  mode: ItemMode;
  article?: "de" | "het";
  /** Uttalehjelp på norsk, kun der lyden er en kjent felle. */
  hint?: string;
  /** Bruksnotat: register, falske venner, praktisk kontekst. */
  note?: string;
}

export interface Deck {
  version: number;
  source: string;
  target: string;
  description: string;
  items: DeckItem[];
}

export interface RoutineBlock {
  id: string;
  label: string;
  minutes: number;
  required: boolean;
  where: string;
  detail: string;
}

export interface PlanTask {
  id: string;
  label: string;
}

export interface PlanWeek {
  unit: number;
  title: string;
  goal: string;
  why: string;
  sounds: string[];
  scenarios: string[];
  milestone: string;
  tasks: PlanTask[];
}

export interface Plan {
  version: number;
  goal: string;
  dailyRoutine: RoutineBlock[];
  weeks: PlanWeek[];
  scenarioLabels: Record<string, string>;
}

export interface MinimalPair {
  a: string;
  b: string;
  note?: string;
}

export interface SoundDrill {
  id: string;
  label: string;
  unit: number;
  priority: "høy" | "middels" | "lav";
  spellings: string[];
  description: string;
  norwegianTip: string;
  commonError: string;
  words: string[];
  minimalPairs: MinimalPair[];
  tongueTwister: { nl: string; no: string; note?: string };
}

export interface Pronunciation {
  version: number;
  note: string;
  sounds: SoundDrill[];
}

export interface GrammarExample {
  nl: string;
  no: string;
}

export interface GrammarPattern {
  id: number;
  unit: number;
  title: string;
  rule: string;
  norwegianBridge: string;
  examples: GrammarExample[];
  pitfall: string | null;
}

export interface Grammar {
  version: number;
  note: string;
  patterns: GrammarPattern[];
}
