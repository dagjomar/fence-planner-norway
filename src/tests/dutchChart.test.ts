import { describe, it, expect } from "vitest";
import { axisTicks } from "@/lib/dutch/chart";

describe("axisTicks", () => {
  it("starter på null og når minst opp til toppen", () => {
    // Toppmerket er nevneren søylehøydene regnes mot. Havner det under
    // toppverdien, stikker den høyeste søylen utenfor grafen.
    for (const peak of [1, 2, 3, 5, 7, 11, 12, 13, 40, 137, 1000]) {
      const ticks = axisTicks(peak);
      expect(ticks[0]).toBe(0);
      expect(ticks[ticks.length - 1]).toBeGreaterThanOrEqual(peak);
    }
  });

  it("gir jevnt fordelte merker", () => {
    const ticks = axisTicks(137);
    const steps = ticks.slice(1).map((tick, index) => tick - ticks[index]);
    expect(new Set(steps).size).toBe(1);
  });

  it("gir bare heltall, siden aksen teller kort", () => {
    for (const peak of [1, 2, 3, 5, 7, 11, 13, 40, 137]) {
      for (const tick of axisTicks(peak)) {
        expect(Number.isInteger(tick)).toBe(true);
      }
    }
  });

  it("holder seg til få merker også for store tall", () => {
    expect(axisTicks(1000).length).toBeLessThanOrEqual(6);
    expect(axisTicks(3).length).toBeLessThanOrEqual(6);
  });

  it("gir en brukbar akse for en tom uke", () => {
    expect(axisTicks(0)).toEqual([0, 1]);
  });
});
