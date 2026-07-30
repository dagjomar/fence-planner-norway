import { describe, it, expect } from "vitest";
import { formatCountdown, formatMinutes, formatUntil, plural } from "@/lib/dutch/format";

const NOW = new Date("2026-08-01T09:00:00Z");

function inMinutes(minutes: number): string {
  return new Date(NOW.getTime() + minutes * 60_000).toISOString();
}

describe("formatUntil", () => {
  it("bruker minutter innenfor timen", () => {
    expect(formatUntil(inMinutes(1), NOW)).toBe("1 min");
    expect(formatUntil(inMinutes(10), NOW)).toBe("10 min");
  });

  it("går over til timer og dager", () => {
    expect(formatUntil(inMinutes(120), NOW)).toBe("2 t");
    expect(formatUntil(inMinutes(60 * 24), NOW)).toBe("1 dag");
    expect(formatUntil(inMinutes(60 * 24 * 5), NOW)).toBe("5 dager");
  });

  it("sier «nå» om noe allerede forfaller", () => {
    expect(formatUntil(inMinutes(-5), NOW)).toBe("nå");
    expect(formatUntil(NOW.toISOString(), NOW)).toBe("nå");
  });
});

describe("formatCountdown", () => {
  it("bruker dager under to uker", () => {
    expect(formatCountdown(0)).toBe("i dag");
    expect(formatCountdown(1)).toBe("i morgen");
    expect(formatCountdown(9)).toBe("9 dager");
  });

  it("bruker uker over to uker", () => {
    expect(formatCountdown(14)).toBe("2 uker");
    expect(formatCountdown(35)).toBe("5 uker");
    expect(formatCountdown(23)).toBe("3 uker og 2 dager");
    expect(formatCountdown(22)).toBe("3 uker og 1 dag");
  });

  it("håndterer at reisen har startet", () => {
    expect(formatCountdown(-1)).toBe("reisen har startet");
  });
});

describe("formatMinutes", () => {
  it("runder til nærmeste minutt", () => {
    expect(formatMinutes(30)).toBe("under 1 min");
    expect(formatMinutes(60)).toBe("1 min");
    expect(formatMinutes(605)).toBe("10 min");
  });
});

describe("plural", () => {
  it("velger riktig form", () => {
    expect(plural(1, "dag", "dager")).toBe("1 dag");
    expect(plural(0, "dag", "dager")).toBe("0 dager");
    expect(plural(4, "dag", "dager")).toBe("4 dager");
  });
});
