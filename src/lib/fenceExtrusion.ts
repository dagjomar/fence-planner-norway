import { buffer, lineString } from "@turf/turf";
import type { EditableFeature } from "@/types";
import { isLineFeature } from "@/lib/featureHelpers";

/** Default fence height when `heightCm` is missing (1 m). */
export const DEFAULT_FENCE_HEIGHT_M = 1;

/**
 * Visual footprint width for extruded fences (metres).
 * MapLibre fill-extrusion needs a polygon; thin real-world posts (~few cm)
 * disappear at planning zoom, so this is slightly exaggerated.
 */
export const FENCE_VISUAL_WIDTH_M = 0.12;

export function fenceHeightMetres(properties: Record<string, unknown>): number {
  const cm = properties.heightCm;
  if (typeof cm === "number" && Number.isFinite(cm) && cm > 0) return cm / 100;
  return DEFAULT_FENCE_HEIGHT_M;
}

/**
 * Convert LineString fence features to buffered polygons for MapLibre
 * `fill-extrusion` (lines alone cannot be extruded).
 */
export function buildExtrudedFenceGeoJson(
  features: EditableFeature[],
  selectedId: string | null,
  widthMetres = FENCE_VISUAL_WIDTH_M,
): GeoJSON.FeatureCollection {
  const out: GeoJSON.Feature[] = [];
  const radius = widthMetres / 2;

  for (const f of features) {
    if (!isLineFeature(f) || f.geometry.coordinates.length < 2) continue;

    const buffered = buffer(lineString(f.geometry.coordinates), radius, {
      units: "meters",
      steps: 4,
    });
    if (!buffered?.geometry) continue;

    out.push({
      type: "Feature",
      id: f.id,
      geometry: buffered.geometry,
      properties: {
        id: f.id,
        _height: fenceHeightMetres(f.properties),
        _selected: f.id === selectedId ? 1 : 0,
        _muted: f.properties.includeInQuote === false ? 1 : 0,
      },
    });
  }

  return { type: "FeatureCollection", features: out };
}
