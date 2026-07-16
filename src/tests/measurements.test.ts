import { describe, it, expect } from "vitest";
import { calculatedLengthMetres, officialLengthMetres, projectTotals, formatMetres } from "@/lib/measurements";
import { validateGeoJsonImport } from "@/lib/geojson";
import type { FenceFeature } from "@/types";

const baseProps = {
  name: "t", segmentNumber: "T1", ownerGroup: "GL16", responsibleProperty: "GL16",
  category: "property-boundary" as const, status: "proposed" as const, fenceType: "vinyl-picket",
  installationType: "ground-mounted", heightCm: 100, foundationType: "x", lighting: false,
  lengthOverrideMetres: null as number | null, description: "", supplierComment: "", dovreComment: "", includeInQuote: true,
};
function mk(id: string, coords: [number, number][], overrides: Partial<typeof baseProps> = {}): FenceFeature {
  return { type: "Feature", id, geometry: { type: "LineString", coordinates: coords }, properties: { ...baseProps, ...overrides } };
}

describe("measurements", () => {
  it("computes length in metres (geodesic)", () => {
    const d = calculatedLengthMetres([[10.3693299, 63.3863083], [10.3698872, 63.3862035]]);
    expect(d).toBeGreaterThan(20);
    expect(d).toBeLessThan(40);
  });

  it("official length uses override when present", () => {
    const f = mk("a", [[10, 63], [10.001, 63]], { lengthOverrideMetres: 27.27 });
    expect(officialLengthMetres(f)).toBe(27.27);
  });

  it("official length falls back to calculated", () => {
    const f = mk("a", [[10, 63], [10.001, 63]]);
    expect(officialLengthMetres(f)).toBeGreaterThan(0);
  });

  it("formatMetres uses comma decimal separator", () => {
    expect(formatMetres(12.404)).toBe("12,40 m");
  });

  it("project totals aggregate correctly", () => {
    const a = mk("a", [[10, 63], [10.001, 63]], { lengthOverrideMetres: 10, responsibleProperty: "GL16", includeInQuote: true });
    const b = mk("b", [[10, 63], [10.001, 63]], { lengthOverrideMetres: 20, responsibleProperty: "Delt", includeInQuote: false, lighting: true });
    const t = projectTotals([a, b]);
    expect(t.total).toBe(30);
    expect(t.inQuote).toBe(10);
    expect(t.shared).toBe(20);
    expect(t.withLighting).toBe(20);
    expect(t.byProperty.GL16).toBe(10);
    expect(t.segmentCount).toBe(2);
  });
});

describe("geojson import validation", () => {
  it("accepts a valid LineString FeatureCollection", () => {
    const fc = { type: "FeatureCollection", features: [{ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: [[10, 63], [10.001, 63]] } }] };
    const r = validateGeoJsonImport(JSON.stringify(fc));
    expect(r.ok).toBe(true);
    expect(r.count).toBe(1);
  });
  it("rejects malformed JSON", () => {
    const r = validateGeoJsonImport("{not json");
    expect(r.ok).toBe(false);
  });
  it("rejects when no supported geometry present", () => {
    const r = validateGeoJsonImport(JSON.stringify({ type: "FeatureCollection", features: [{ type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [] } }] }));
    expect(r.ok).toBe(false);
  });
});
