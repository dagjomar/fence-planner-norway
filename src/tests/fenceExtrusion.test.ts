import { describe, it, expect } from "vitest";
import {
  buildExtrudedFenceGeoJson,
  fenceHeightMetres,
  DEFAULT_FENCE_HEIGHT_M,
  FENCE_VISUAL_WIDTH_M,
} from "@/lib/fenceExtrusion";
import type { EditableFeature } from "@/types";

function line(
  id: string,
  coords: [number, number][],
  props: Record<string, unknown> = {},
): EditableFeature {
  return {
    type: "Feature",
    id,
    geometry: { type: "LineString", coordinates: coords },
    properties: props,
  };
}

describe("fenceExtrusion", () => {
  it("uses heightCm in metres when present", () => {
    expect(fenceHeightMetres({ heightCm: 180 })).toBe(1.8);
  });

  it("falls back to default height", () => {
    expect(fenceHeightMetres({})).toBe(DEFAULT_FENCE_HEIGHT_M);
    expect(fenceHeightMetres({ heightCm: 0 })).toBe(DEFAULT_FENCE_HEIGHT_M);
  });

  it("buffers line features into polygons with height", () => {
    const features = [
      line("a", [
        [10.3693, 63.3863],
        [10.3699, 63.3862],
      ], { heightCm: 120 }),
      {
        type: "Feature" as const,
        id: "p",
        geometry: { type: "Point" as const, coordinates: [10.3693, 63.3863] as [number, number] },
        properties: {},
      },
    ];

    const fc = buildExtrudedFenceGeoJson(features, "a", FENCE_VISUAL_WIDTH_M);
    expect(fc.features).toHaveLength(1);
    expect(fc.features[0].geometry.type).toMatch(/Polygon/);
    expect(fc.features[0].properties).toMatchObject({
      id: "a",
      _height: 1.2,
      _selected: 1,
    });
  });

  it("skips lines with fewer than two coordinates", () => {
    const fc = buildExtrudedFenceGeoJson(
      [line("short", [[10, 63]])],
      null,
    );
    expect(fc.features).toHaveLength(0);
  });
});
