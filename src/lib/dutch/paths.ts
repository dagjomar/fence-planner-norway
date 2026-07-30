/**
 * Statiske datafiler ligger under `public/data/`, og GitHub Pages-bygget
 * serverer appen fra en understi. Alle fetch-stier må derfor prefikses.
 */
export function withBase(path: string): string {
  const base = (import.meta.env.BASE_URL || "/").replace(/\/$/, "");
  return `${base}${path}`;
}

export const DUTCH_DATA = {
  deck: () => withBase("/data/nederlandsk/deck.json"),
  plan: () => withBase("/data/nederlandsk/plan.json"),
  pronunciation: () => withBase("/data/nederlandsk/pronunciation.json"),
  grammar: () => withBase("/data/nederlandsk/grammar.json"),
};
