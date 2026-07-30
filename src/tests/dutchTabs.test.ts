import { describe, it, expect } from "vitest";
import { readTabFromHash } from "@/lib/dutch/tabs";

describe("readTabFromHash", () => {
  it("plukker fanen ut av en delt lenke", () => {
    expect(readTabFromHash("#uttale")).toBe("uttale");
    expect(readTabFromHash("#grammatikk")).toBe("grammatikk");
    expect(readTabFromHash("#innstillinger")).toBe("innstillinger");
  });

  it("takler hash uten firkantparentes", () => {
    expect(readTabFromHash("plan")).toBe("plan");
  });

  it("faller tilbake til oversikt for ukjent eller tom hash", () => {
    expect(readTabFromHash("")).toBe("oversikt");
    expect(readTabFromHash("#")).toBe("oversikt");
    expect(readTabFromHash("#finnesikke")).toBe("oversikt");
  });
});
