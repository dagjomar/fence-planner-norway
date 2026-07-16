import type { EditableFeature } from "@/types";

interface ImportResult {
  ok: boolean;
  count: number;
  features: EditableFeature[];
  error?: string;
}

let counter = 0;
function nextId(prefix = "import") {
  counter += 1;
  return `${prefix}-${Date.now()}-${counter}`;
}

export function validateGeoJsonImport(text: string): ImportResult {
  try {
    const raw = JSON.parse(text);
    if (!raw || typeof raw !== "object") {
      return { ok: false, count: 0, features: [], error: "Ikke gyldig JSON-objekt." };
    }

    const list =
      raw.type === "FeatureCollection"
        ? raw.features
        : raw.type === "Feature"
          ? [raw]
          : null;
    if (!Array.isArray(list)) {
      return { ok: false, count: 0, features: [], error: "Forventet FeatureCollection eller Feature." };
    }

    const features: EditableFeature[] = [];
    for (const f of list) {
      const g = f?.geometry;
      if (!g) continue;
      const props = { ...(f.properties ?? {}) };

      if (g.type === "LineString" && Array.isArray(g.coordinates) && g.coordinates.length >= 2) {
        features.push({
          type: "Feature",
          id: typeof f.id === "string" ? f.id : nextId("line"),
          geometry: { type: "LineString", coordinates: g.coordinates as [number, number][] },
          properties: props,
        });
      } else if (g.type === "Point" && Array.isArray(g.coordinates) && g.coordinates.length === 2) {
        features.push({
          type: "Feature",
          id: typeof f.id === "string" ? f.id : nextId("point"),
          geometry: { type: "Point", coordinates: g.coordinates as [number, number] },
          properties: props,
        });
      }
    }

    if (features.length === 0) {
      return { ok: false, count: 0, features: [], error: "Ingen støttet geometri funnet (LineString/Point)." };
    }
    return { ok: true, count: features.length, features };
  } catch (e) {
    return { ok: false, count: 0, features: [], error: (e as Error).message };
  }
}

export function featuresToExport(features: EditableFeature[]) {
  return {
    type: "FeatureCollection",
    features: features.map(({ type, id, geometry, properties }) => ({
      type,
      id,
      geometry,
      properties: stripInternalProps(properties),
    })),
  };
}

function stripInternalProps(props: Record<string, unknown>) {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(props)) {
    if (!k.startsWith("_")) out[k] = v;
  }
  return out;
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
