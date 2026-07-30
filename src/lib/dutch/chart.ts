/**
 * Heltallige merker fra 0 til og med et tall som alltid ligger på eller over
 * toppen, slik at aksen verken viser desimaler for noe som telles i kort eller
 * lar en søyle stikke utenfor rammen. Toppen tvinges til minst 1 fordi en uke
 * uten økter ellers ville gitt divisjon på null.
 */
export function axisTicks(peak: number): number[] {
  const top = Math.max(1, Math.ceil(peak));
  const step = Math.max(1, Math.ceil(top / 4));
  const ceiling = step * Math.ceil(top / step);
  const ticks: number[] = [];
  for (let value = 0; value <= ceiling; value += step) ticks.push(value);
  return ticks;
}
