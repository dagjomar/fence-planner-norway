import { describe, expect, it } from "vitest";
import {
  SNAP_THRESHOLD_PX,
  closestPointOnSegment,
  extractPolygonSnapGeometry,
  findSnapTarget,
  interpolateLngLat,
  type LngLat,
} from "@/lib/snapGeometry";

describe("closestPointOnSegment", () => {
  it("returns midpoint when P projects onto the segment", () => {
    const hit = closestPointOnSegment(5, 10, 0, 0, 10, 0);
    expect(hit.t).toBeCloseTo(0.5);
    expect(hit.x).toBeCloseTo(5);
    expect(hit.y).toBeCloseTo(0);
    expect(hit.distance).toBeCloseTo(10);
  });

  it("clamps to start endpoint", () => {
    const hit = closestPointOnSegment(-5, 3, 0, 0, 10, 0);
    expect(hit.t).toBe(0);
    expect(hit.x).toBe(0);
    expect(hit.y).toBe(0);
    expect(hit.distance).toBeCloseTo(Math.hypot(5, 3));
  });

  it("clamps to end endpoint", () => {
    const hit = closestPointOnSegment(15, 4, 0, 0, 10, 0);
    expect(hit.t).toBe(1);
    expect(hit.x).toBe(10);
    expect(hit.y).toBe(0);
  });

  it("handles zero-length segments", () => {
    const hit = closestPointOnSegment(3, 4, 1, 1, 1, 1);
    expect(hit.t).toBe(0);
    expect(hit.x).toBe(1);
    expect(hit.y).toBe(1);
    expect(hit.distance).toBeCloseTo(Math.hypot(2, 3));
  });
});

describe("interpolateLngLat", () => {
  it("interpolates linearly", () => {
    expect(interpolateLngLat([10, 60], [20, 70], 0.25)).toEqual([12.5, 62.5]);
  });
});

describe("extractPolygonSnapGeometry", () => {
  it("dedupes closed ring endpoints and builds edges", () => {
    const ring: LngLat[] = [
      [0, 0],
      [10, 0],
      [10, 10],
      [0, 10],
      [0, 0],
    ];
    const { vertices, edges } = extractPolygonSnapGeometry([ring]);
    expect(vertices).toHaveLength(4);
    expect(edges).toHaveLength(4);
    expect(edges[0]).toEqual([
      [0, 0],
      [10, 0],
    ]);
    expect(edges[3]).toEqual([
      [0, 10],
      [0, 0],
    ]);
  });
});

describe("findSnapTarget", () => {
  /** Identity project: treat lng/lat as screen x/y for unit tests. */
  const project = (c: LngLat) => ({ x: c[0], y: c[1] });

  it("snaps to nearest vertex within threshold", () => {
    const snapped = findSnapTarget([5, 5], project, {
      vertices: [
        [0, 0],
        [10, 6],
      ],
      thresholdPx: SNAP_THRESHOLD_PX,
    });
    expect(snapped).toEqual([10, 6]);
  });

  it("snaps to closest point on an edge when no vertex is near", () => {
    const snapped = findSnapTarget([50, 3], project, {
      vertices: [
        [0, 0],
        [100, 0],
      ],
      edges: [
        [
          [0, 0],
          [100, 0],
        ],
      ],
      thresholdPx: SNAP_THRESHOLD_PX,
    });
    expect(snapped).toEqual([50, 0]);
  });

  it("prefers a vertex over a closer edge when both are within threshold", () => {
    // Cursor at (5, 5): edge is 5px away (onto y=0), vertex (0,0) is ~7px — both < 14
    const snapped = findSnapTarget([5, 5], project, {
      vertices: [[0, 0]],
      edges: [
        [
          [0, 0],
          [100, 0],
        ],
      ],
      thresholdPx: SNAP_THRESHOLD_PX,
    });
    expect(snapped).toEqual([0, 0]);
  });

  it("returns null when nothing is within threshold", () => {
    const snapped = findSnapTarget([50, 50], project, {
      vertices: [[0, 0]],
      edges: [
        [
          [0, 0],
          [10, 0],
        ],
      ],
      thresholdPx: SNAP_THRESHOLD_PX,
    });
    expect(snapped).toBeNull();
  });
});
