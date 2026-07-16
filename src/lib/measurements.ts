import { length as turfLength, lineString, point } from "@turf/turf";
import type { FenceFeature, FenceCollection } from "@/types";

/** Meter length of a LineString feature (geodesic via Turf). */
export function calculatedLengthMetres(coords: [number, number][]): number {
  if (!coords || coords.length < 2) return 0;
  return turfLength(lineString(coords), { units: "meters" });
}

/** Official displayed length: override if set, else calculated. */
export function officialLengthMetres(f: FenceFeature): number {
  const override = f.properties.lengthOverrideMetres;
  if (typeof override === "number" && Number.isFinite(override) && override > 0) return override;
  return calculatedLengthMetres(f.geometry.coordinates);
}

export function formatMetres(m: number): string {
  return `${m.toFixed(2).replace(".", ",")} m`;
}

export function midpoint(coords: [number, number][]): [number, number] {
  if (coords.length === 0) return [0, 0];
  if (coords.length === 1) return coords[0];
  // Follow along cumulative length to true midpoint
  let total = 0;
  const segs: number[] = [];
  for (let i = 1; i < coords.length; i++) {
    const d = turfLength(lineString([coords[i - 1], coords[i]]), { units: "meters" });
    segs.push(d);
    total += d;
  }
  const half = total / 2;
  let acc = 0;
  for (let i = 0; i < segs.length; i++) {
    if (acc + segs[i] >= half) {
      const t = (half - acc) / segs[i];
      const [x1, y1] = coords[i];
      const [x2, y2] = coords[i + 1];
      return [x1 + (x2 - x1) * t, y1 + (y2 - y1) * t];
    }
    acc += segs[i];
  }
  return coords[Math.floor(coords.length / 2)];
}

export function _pointForTests(lon: number, lat: number) {
  return point([lon, lat]);
}

export interface TotalsFilterableFeature {
  properties: {
    includeInQuote: boolean;
    lighting: boolean;
    fenceType: string;
    responsibleProperty: string;
    ownerGroup: string;
    category: string;
  };
  _length: number;
}

export function projectTotals(features: FenceFeature[]) {
  const rows = features.map((f) => ({ ...f, _length: officialLengthMetres(f) }));
  const sum = (pred: (f: (typeof rows)[number]) => boolean) =>
    rows.filter(pred).reduce((s, f) => s + f._length, 0);

  const total = sum(() => true);
  const inQuote = sum((f) => f.properties.includeInQuote);
  const byProperty: Record<string, number> = {};
  const byType: Record<string, number> = {};
  const withLighting = sum((f) => f.properties.lighting);
  const shared = sum((f) => f.properties.responsibleProperty === "Delt");

  for (const f of rows) {
    byProperty[f.properties.responsibleProperty] =
      (byProperty[f.properties.responsibleProperty] ?? 0) + f._length;
    byType[f.properties.fenceType] = (byType[f.properties.fenceType] ?? 0) + f._length;
  }

  return {
    total,
    inQuote,
    byProperty,
    byType,
    withLighting,
    shared,
    segmentCount: features.length,
  };
}

export function isValidFenceCollection(v: unknown): v is FenceCollection {
  if (!v || typeof v !== "object") return false;
  const c = v as Partial<FenceCollection>;
  return c.type === "FeatureCollection" && Array.isArray(c.features);
}
