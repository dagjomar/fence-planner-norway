/** Kort, norsk tidsangivelse for når et kort kommer tilbake. */
export function formatUntil(iso: string, now: Date = new Date()): string {
  const ms = new Date(iso).getTime() - now.getTime();
  if (ms <= 0) return "nå";

  const minutes = Math.round(ms / 60_000);
  if (minutes < 60) return `${Math.max(1, minutes)} min`;

  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} t`;

  const days = Math.round(hours / 24);
  return days === 1 ? "1 dag" : `${days} dager`;
}

export function formatMinutes(seconds: number): string {
  if (seconds < 60) return "under 1 min";
  const minutes = Math.round(seconds / 60);
  return minutes === 1 ? "1 min" : `${minutes} min`;
}

/** «5 uker og 2 dager» – gir en mer håndgripelig følelse enn bare dagtallet. */
export function formatCountdown(days: number): string {
  if (days < 0) return "reisen har startet";
  if (days === 0) return "i dag";
  if (days === 1) return "i morgen";
  if (days < 14) return `${days} dager`;
  const weeks = Math.floor(days / 7);
  const rest = days % 7;
  if (rest === 0) return `${weeks} uker`;
  return `${weeks} uker og ${rest} ${rest === 1 ? "dag" : "dager"}`;
}

export function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}
