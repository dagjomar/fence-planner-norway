import type { TempFeature } from "@/types";

interface ImportPreview {
  ok: boolean;
  count: number;
  features: TempFeature[];
  error?: string;
}

let counter = 0;
function nextId(prefix = "temp") {
  counter += 1;
  return `${prefix}-${Date.now()}-${counter}`;
}

export function validateGeoJsonImport(text: string): ImportPreview {
  try {
    const raw = JSON.parse(text);
    if (!raw || typeof raw !== "object") return { ok: false, count: 0, features: [], error: "Ikke gyldig JSON-objekt." };

    const features: TempFeature[] = [];
    const list = raw.type === "FeatureCollection" ? raw.features : raw.type === "Feature" ? [raw] : null;
    if (!Array.isArray(list)) return { ok: false, count: 0, features: [], error: "Forventet FeatureCollection eller Feature." };

    for (const f of list) {
      const g = f?.geometry;
      if (!g) continue;
      if (g.type === "LineString" && Array.isArray(g.coordinates) && g.coordinates.length >= 2) {
        features.push({
          type: "Feature",
          id: nextId("import-line"),
          geometry: { type: "LineString", coordinates: g.coordinates as [number, number][] },
          properties: {
            kind: "line",
            name: f.properties?.name ?? "Importert linje",
            note: f.properties?.note ?? "",
            createdAt: new Date().toISOString(),
          },
        });
      } else if (g.type === "Point" && Array.isArray(g.coordinates) && g.coordinates.length === 2) {
        features.push({
          type: "Feature",
          id: nextId("import-point"),
          geometry: { type: "Point", coordinates: g.coordinates as [number, number] },
          properties: { kind: "point", name: f.properties?.name ?? "Importert punkt", createdAt: new Date().toISOString() },
        });
      }
    }

    if (features.length === 0) return { ok: false, count: 0, features: [], error: "Ingen støttet geometri funnet (LineString/Point)." };
    return { ok: true, count: features.length, features };
  } catch (e) {
    return { ok: false, count: 0, features: [], error: (e as Error).message };
  }
}

export function toFeatureCollection(features: unknown[]) {
  return { type: "FeatureCollection", features };
}

export function downloadGeoJson(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/geo+json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function todayIsoDate() {
  return new Date().toISOString().slice(0, 10);
}
