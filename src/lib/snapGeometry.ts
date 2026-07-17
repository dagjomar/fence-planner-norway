/** Screen-pixel snap radius used when drawing. */
export const SNAP_THRESHOLD_PX = 14;

export type LngLat = [number, number];
export type ScreenPoint = { x: number; y: number };

/** Closest point on segment AB to P (inclusive endpoints). */
export function closestPointOnSegment(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
): { x: number; y: number; t: number; distance: number } {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  let t = 0;
  if (lenSq > 0) {
    t = ((px - ax) * dx + (py - ay) * dy) / lenSq;
    t = Math.max(0, Math.min(1, t));
  }
  const x = ax + t * dx;
  const y = ay + t * dy;
  return { x, y, t, distance: Math.hypot(px - x, py - y) };
}

/** Interpolate lng/lat along a segment by the same t used in screen space. */
export function interpolateLngLat(a: LngLat, b: LngLat, t: number): LngLat {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

export type ProjectFn = (coord: LngLat) => ScreenPoint;

/**
 * Find the nearest vertex (priority) or edge point within `thresholdPx`.
 * Vertices win over edges whenever both are within the threshold.
 */
export function findSnapTarget(
  cursor: LngLat,
  project: ProjectFn,
  options: {
    vertices?: LngLat[];
    /** Line/ring segments as [start, end] pairs in lng/lat. */
    edges?: [LngLat, LngLat][];
    thresholdPx?: number;
  },
): LngLat | null {
  const threshold = options.thresholdPx ?? SNAP_THRESHOLD_PX;
  const px = project(cursor);

  let bestVertex: { d: number; c: LngLat } | null = null;
  for (const c of options.vertices ?? []) {
    const p = project(c);
    const d = Math.hypot(p.x - px.x, p.y - px.y);
    if (d <= threshold && (!bestVertex || d < bestVertex.d)) {
      bestVertex = { d, c };
    }
  }
  if (bestVertex) return bestVertex.c;

  let bestEdge: { d: number; c: LngLat } | null = null;
  for (const [a, b] of options.edges ?? []) {
    const pa = project(a);
    const pb = project(b);
    const hit = closestPointOnSegment(px.x, px.y, pa.x, pa.y, pb.x, pb.y);
    if (hit.distance <= threshold && (!bestEdge || hit.distance < bestEdge.d)) {
      bestEdge = { d: hit.distance, c: interpolateLngLat(a, b, hit.t) };
    }
  }
  return bestEdge ? bestEdge.c : null;
}

/** Collect vertices and edge pairs from polygon rings (closed rings OK). */
export function extractPolygonSnapGeometry(
  rings: LngLat[][],
): { vertices: LngLat[]; edges: [LngLat, LngLat][] } {
  const vertices: LngLat[] = [];
  const edges: [LngLat, LngLat][] = [];

  for (const ring of rings) {
    if (ring.length < 2) continue;
    const closed =
      ring[0][0] === ring[ring.length - 1][0] &&
      ring[0][1] === ring[ring.length - 1][1];
    const uniqueCount = closed ? ring.length - 1 : ring.length;
    if (uniqueCount < 2) continue;

    for (let i = 0; i < uniqueCount; i++) {
      vertices.push(ring[i]);
      const j = (i + 1) % uniqueCount;
      edges.push([ring[i], ring[j]]);
    }
  }

  return { vertices, edges };
}
