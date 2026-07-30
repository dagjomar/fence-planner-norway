export const TABS = [
  { value: "oversikt", label: "Oversikt" },
  { value: "ov", label: "Øv" },
  { value: "uttale", label: "Uttale" },
  { value: "fraser", label: "Fraser" },
  { value: "plan", label: "Plan" },
  { value: "grammatikk", label: "Grammatikk" },
  { value: "innstillinger", label: "Innstillinger" },
] as const;

export type TabValue = (typeof TABS)[number]["value"];

/**
 * Fanen ligger i URL-ens hash, slik at en økt kan deles eller bokmerkes.
 * Ukjent verdi faller tilbake til oversikten framfor å vise en tom app.
 */
export function readTabFromHash(hash: string = window.location.hash): TabValue {
  const value = hash.replace(/^#/, "");
  return TABS.some((entry) => entry.value === value) ? (value as TabValue) : "oversikt";
}
