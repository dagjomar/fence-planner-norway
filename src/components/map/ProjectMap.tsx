import { useEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import maplibregl from "maplibre-gl";
import type { Map as MLMap, MapLayerMouseEvent, MapMouseEvent } from "maplibre-gl";
import { BASEMAPS, OWNER_COLORS, type BasemapId } from "@/lib/mapConfig";
import { calculatedLengthMetres, formatMetres } from "@/lib/measurements";
import {
  buildEditVerticesGeoJson,
  buildLabelGeoJson,
  buildMapGeoJson,
  featureLabel,
} from "@/lib/featureHelpers";
import { buildExtrudedFenceGeoJson } from "@/lib/fenceExtrusion";
import { EMPTY_PROPERTY_BOUNDARIES } from "@/lib/matrikkel";
import {
  extractPolygonSnapGeometry,
  findSnapTarget,
  type LngLat,
} from "@/lib/snapGeometry";
import type { EditableFeature, ProjectConfig, PropertyBoundaryCollection } from "@/types";

interface Props {
  project: ProjectConfig;
  features: EditableFeature[];
  basemap: BasemapId;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onViewChange?: (view: {
    center: [number, number];
    zoom: number;
    pitch: number;
    bearing: number;
  }) => void;
  onUpdateGeometry: (id: string, geometry: EditableFeature["geometry"]) => void;
  showPropertyBoundaries?: boolean;
  propertyBoundaries?: PropertyBoundaryCollection;
  extrudeFences?: boolean;
  drawing: {
    tool: "line" | "point" | null;
    snap: boolean;
    onFinishLine: (coords: [number, number][]) => void;
    onAddPoint: (coord: [number, number]) => void;
  };
}

export default function ProjectMap(props: Props) {
  const {
    project,
    features,
    basemap,
    selectedId,
    onSelect,
    onViewChange,
    onUpdateGeometry,
    drawing,
    showPropertyBoundaries = false,
    propertyBoundaries = EMPTY_PROPERTY_BOUNDARIES,
    extrudeFences = false,
  } = props;

  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MLMap | null>(null);
  const [ready, setReady] = useState(false);
  const drawCoordsRef = useRef<[number, number][]>([]);
  const [drawCoords, setDrawCoords] = useState<[number, number][]>([]);
  const hoverCoordRef = useRef<[number, number] | null>(null);
  const [hoverCoord, setHoverCoord] = useState<[number, number] | null>(null);

  const drawingRef = useRef(drawing);
  drawingRef.current = drawing;
  const featuresRef = useRef(features);
  featuresRef.current = features;
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;
  const onUpdateGeometryRef = useRef(onUpdateGeometry);
  onUpdateGeometryRef.current = onUpdateGeometry;
  const onViewChangeRef = useRef(onViewChange);
  onViewChangeRef.current = onViewChange;
  const selectedIdRef = useRef(selectedId);
  selectedIdRef.current = selectedId;
  const showPropertyBoundariesRef = useRef(showPropertyBoundaries);
  showPropertyBoundariesRef.current = showPropertyBoundaries;
  const propertyBoundariesRef = useRef(propertyBoundaries);
  propertyBoundariesRef.current = propertyBoundaries;
  const extrudeFencesRef = useRef(extrudeFences);
  extrudeFencesRef.current = extrudeFences;

  const dragVertexRef = useRef<{ featureId: string; index: number } | null>(null);
  const notePopupRef = useRef<maplibregl.Popup | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: BASEMAPS[basemap].style,
      center: project.map.center,
      zoom: project.map.zoom,
      pitch: project.map.pitch ?? 0,
      bearing: project.map.bearing ?? 0,
      minZoom: project.map.minZoom,
      maxZoom: project.map.maxZoom,
    });
    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), "top-right");
    map.addControl(new maplibregl.ScaleControl({ unit: "metric" }), "bottom-left");
    mapRef.current = map;

    function reportView() {
      const c = map.getCenter();
      onViewChangeRef.current?.({
        center: [c.lng, c.lat],
        zoom: map.getZoom(),
        pitch: map.getPitch(),
        bearing: map.getBearing(),
      });
    }

    map.on("load", () => {
      setReady(true);
      addSourcesAndLayers(map);
      reportView();
    });
    map.on("moveend", reportView);
    return () => {
      map.remove();
      mapRef.current = null;
      setReady(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    map.setStyle(BASEMAPS[basemap].style);
    map.once("styledata", () => addSourcesAndLayers(map));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [basemap]);

  const lineClickHandlerRef = useRef<((e: MapLayerMouseEvent) => void) | null>(null);
  const extrusionClickHandlerRef = useRef<((e: MapLayerMouseEvent) => void) | null>(null);
  const pointClickHandlerRef = useRef<((e: MapLayerMouseEvent) => void) | null>(null);
  const vertexDownHandlerRef = useRef<((e: MapLayerMouseEvent) => void) | null>(null);

  function addSourcesAndLayers(map: MLMap) {
    const boundaryVisibility = showPropertyBoundariesRef.current ? "visible" : "none";
    const extrude = extrudeFencesRef.current;
    const lineVisibility = extrude ? "none" : "visible";
    const extrusionVisibility = extrude ? "visible" : "none";

    map.addSource("property-boundaries", {
      type: "geojson",
      data: propertyBoundariesRef.current,
    });
    map.addLayer({
      id: "property-boundaries-fill",
      type: "fill",
      source: "property-boundaries",
      layout: { visibility: boundaryVisibility },
      paint: {
        "fill-color": [
          "match",
          ["get", "code"],
          "GL16", OWNER_COLORS.GL16,
          "GL18", OWNER_COLORS.GL18,
          "GL20", OWNER_COLORS.GL20,
          "#64748b",
        ],
        "fill-opacity": 0.12,
      },
    });
    map.addLayer({
      id: "property-boundaries-outline",
      type: "line",
      source: "property-boundaries",
      layout: { visibility: boundaryVisibility },
      paint: {
        "line-color": [
          "match",
          ["get", "code"],
          "GL16", OWNER_COLORS.GL16,
          "GL18", OWNER_COLORS.GL18,
          "GL20", OWNER_COLORS.GL20,
          "#64748b",
        ],
        "line-width": 1.75,
        "line-opacity": 0.55,
      },
    });
    map.addLayer({
      id: "property-boundaries-label",
      type: "symbol",
      source: "property-boundaries",
      layout: {
        visibility: boundaryVisibility,
        "text-field": ["concat", ["get", "address"], "\n", ["get", "matrikkelNr"]],
        "text-size": 15,
        "text-font": ["Noto Sans Regular"],
        "text-anchor": "center",
        "text-allow-overlap": false,
      },
      paint: {
        "text-color": "#0f172a",
        "text-halo-color": "#ffffff",
        "text-halo-width": 1.5,
      },
    });

    map.addSource("features", {
      type: "geojson",
      data: buildMapGeoJson(featuresRef.current, selectedIdRef.current),
      promoteId: "id",
    });

    map.addLayer({
      id: "features-line",
      type: "line",
      source: "features",
      filter: ["==", ["get", "_geomType"], "line"],
      layout: { visibility: lineVisibility },
      paint: {
        "line-color": "#dc2626",
        "line-width": ["case", ["==", ["get", "_selected"], 1], 8, 6],
        "line-opacity": ["case", ["==", ["get", "_muted"], 1], 0.45, 1],
        "line-dasharray": [
          "case",
          ["==", ["get", "_dashed"], 1], ["literal", [2, 2]],
          ["==", ["get", "_dashed"], 2], ["literal", [1, 2]],
          ["literal", [1, 0]],
        ] as unknown as maplibregl.DataDrivenPropertyValueSpecification<number[]>,
      },
    });

    map.addSource("features-extruded", {
      type: "geojson",
      data: buildExtrudedFenceGeoJson(featuresRef.current, selectedIdRef.current),
      promoteId: "id",
    });
    map.addLayer({
      id: "features-extrusion",
      type: "fill-extrusion",
      source: "features-extruded",
      layout: { visibility: extrusionVisibility },
      paint: {
        "fill-extrusion-color": [
          "case",
          ["==", ["get", "_muted"], 1],
          "#fca5a5",
          ["==", ["get", "_selected"], 1],
          "#b91c1c",
          "#dc2626",
        ],
        "fill-extrusion-height": ["get", "_height"],
        "fill-extrusion-base": 0,
        "fill-extrusion-opacity": 0.9,
      },
    });

    map.addSource("feature-labels", { type: "geojson", data: buildLabelGeoJson(featuresRef.current) });
    map.addLayer({
      id: "feature-labels",
      type: "symbol",
      source: "feature-labels",
      layout: {
        "text-field": ["get", "label"],
        "text-size": 16,
        "text-font": ["Noto Sans Regular"],
        "text-anchor": "center",
        "text-allow-overlap": true,
        "text-ignore-placement": true,
      },
      paint: {
        "text-color": "#0f172a",
        "text-halo-color": "#ffffff",
        "text-halo-width": 2.5,
      },
    });

    map.addLayer({
      id: "features-point",
      type: "circle",
      source: "features",
      filter: ["==", ["get", "_geomType"], "point"],
      paint: {
        "circle-radius": ["case", ["==", ["get", "_selected"], 1], 10, 8],
        "circle-color": "#0891b2",
        "circle-stroke-color": "#ffffff",
        "circle-stroke-width": 2,
      },
    });

    map.addSource("drawing", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
    map.addLayer({
      id: "drawing-line",
      type: "line",
      source: "drawing",
      filter: ["==", ["geometry-type"], "LineString"],
      paint: { "line-color": "#dc2626", "line-width": 6 },
    });
    map.addLayer({
      id: "drawing-points",
      type: "circle",
      source: "drawing",
      filter: ["==", ["geometry-type"], "Point"],
      paint: { "circle-radius": 6, "circle-color": "#ffffff", "circle-stroke-color": "#dc2626", "circle-stroke-width": 3 },
    });

    map.addSource("edit-vertices", { type: "geojson", data: buildEditVerticesGeoJson(null) });
    map.addLayer({
      id: "edit-vertices",
      type: "circle",
      source: "edit-vertices",
      paint: {
        "circle-radius": 8,
        "circle-color": "#ffffff",
        "circle-stroke-color": "#dc2626",
        "circle-stroke-width": 3,
      },
    });

    attachLayerHandlers(map);
  }

  function attachLayerHandlers(map: MLMap) {
    function selectFromLayerEvent(e: MapLayerMouseEvent) {
      if (drawingRef.current.tool === "line") return;
      if (dragVertexRef.current) return;
      const id = pickFeatureId(e.features, selectedIdRef.current);
      if (id == null) return;
      e.preventDefault();
      const feature = featuresRef.current.find((x) => x.id === id);
      if (feature) showFeaturePopup(map, notePopupRef, feature, [e.lngLat.lng, e.lngLat.lat]);
      onSelectRef.current(id);
    }

    if (lineClickHandlerRef.current) map.off("click", "features-line", lineClickHandlerRef.current);
    lineClickHandlerRef.current = selectFromLayerEvent;
    map.on("click", "features-line", lineClickHandlerRef.current);
    map.on("mouseenter", "features-line", () => (map.getCanvas().style.cursor = "pointer"));
    map.on("mouseleave", "features-line", () => (map.getCanvas().style.cursor = ""));

    if (extrusionClickHandlerRef.current) {
      map.off("click", "features-extrusion", extrusionClickHandlerRef.current);
    }
    extrusionClickHandlerRef.current = selectFromLayerEvent;
    map.on("click", "features-extrusion", extrusionClickHandlerRef.current);
    map.on("mouseenter", "features-extrusion", () => (map.getCanvas().style.cursor = "pointer"));
    map.on("mouseleave", "features-extrusion", () => (map.getCanvas().style.cursor = ""));

    if (pointClickHandlerRef.current) map.off("click", "features-point", pointClickHandlerRef.current);
    pointClickHandlerRef.current = selectFromLayerEvent;
    map.on("click", "features-point", pointClickHandlerRef.current);
    map.on("mouseenter", "features-point", () => (map.getCanvas().style.cursor = "pointer"));
    map.on("mouseleave", "features-point", () => (map.getCanvas().style.cursor = ""));

    if (vertexDownHandlerRef.current) map.off("mousedown", "edit-vertices", vertexDownHandlerRef.current);
    vertexDownHandlerRef.current = (e) => {
      const featureId = selectedIdRef.current;
      if (featureId == null) return;
      // Prefer selecting another segment/point under the cursor over starting a vertex drag
      const overlapping = map.queryRenderedFeatures(e.point, {
        layers: ["features-line", "features-extrusion", "features-point"],
      });
      const other = overlapping.find((f) => featureEventId(f) !== featureId);
      if (other) return;

      e.preventDefault();
      const f = e.features?.[0];
      if (!f) return;
      const index = (f.properties as { index: number }).index;
      dragVertexRef.current = { featureId, index };
      map.dragPan.disable();
      map.getCanvas().style.cursor = "grabbing";
    };
    map.on("mousedown", "edit-vertices", vertexDownHandlerRef.current);
    map.on("mouseenter", "edit-vertices", () => (map.getCanvas().style.cursor = "grab"));
    map.on("mouseleave", "edit-vertices", () => (map.getCanvas().style.cursor = ""));
  }

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;

    function handleMapClick(e: MapMouseEvent) {
      const drawing = drawingRef.current;
      if (!drawing.tool) return;
      const coord: [number, number] = maybeSnap([e.lngLat.lng, e.lngLat.lat]);
      if (drawing.tool === "point") {
        drawing.onAddPoint(coord);
        return;
      }
      const next = [...drawCoordsRef.current, coord];
      drawCoordsRef.current = next;
      setDrawCoords(next);
      updateDrawing(next, hoverCoordRef.current);
    }

    function handleMapMove(e: MapMouseEvent) {
      const drag = dragVertexRef.current;
      if (drag) {
        const feature = featuresRef.current.find((f) => f.id === drag.featureId);
        if (feature?.geometry.type === "LineString") {
          const coords = feature.geometry.coordinates.map((c) => [...c] as [number, number]);
          coords[drag.index] = [e.lngLat.lng, e.lngLat.lat];
          const geometry = { type: "LineString" as const, coordinates: coords };
          onUpdateGeometryRef.current(drag.featureId, geometry);
          updateEditVertices(geometry);
        } else if (feature?.geometry.type === "Point") {
          const geometry = { type: "Point" as const, coordinates: [e.lngLat.lng, e.lngLat.lat] };
          onUpdateGeometryRef.current(drag.featureId, geometry);
          updateEditVertices(geometry);
        }
        return;
      }

      const drawing = drawingRef.current;
      if (drawing.tool !== "line") return;
      const c: [number, number] = maybeSnap([e.lngLat.lng, e.lngLat.lat]);
      hoverCoordRef.current = c;
      setHoverCoord(c);
      updateDrawing(drawCoordsRef.current, c);
    }

    function handleMapUp() {
      if (dragVertexRef.current) {
        dragVertexRef.current = null;
        map.dragPan.enable();
        map.getCanvas().style.cursor = "";
      }
    }

    function handleDblClick(e: MapMouseEvent) {
      const drawing = drawingRef.current;
      if (drawing.tool !== "line") return;
      e.preventDefault();
      if (drawCoordsRef.current.length >= 2) {
        drawing.onFinishLine(drawCoordsRef.current);
      }
      drawCoordsRef.current = [];
      setDrawCoords([]);
      hoverCoordRef.current = null;
      setHoverCoord(null);
      updateDrawing([], null);
    }

    map.on("click", handleMapClick);
    map.on("mousemove", handleMapMove);
    map.on("mouseup", handleMapUp);
    map.on("dblclick", handleDblClick);
    return () => {
      map.off("click", handleMapClick);
      map.off("mousemove", handleMapMove);
      map.off("mouseup", handleMapUp);
      map.off("dblclick", handleDblClick);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  function maybeSnap(coord: [number, number]): [number, number] {
    const drawing = drawingRef.current;
    if (!drawing.snap) return coord;
    const map = mapRef.current;
    if (!map) return coord;

    const vertices: LngLat[] = [];
    for (const f of featuresRef.current) {
      if (f.geometry.type === "LineString") {
        for (const c of f.geometry.coordinates) vertices.push(c as LngLat);
      } else if (f.geometry.type === "Point") {
        vertices.push(f.geometry.coordinates as LngLat);
      }
    }

    const edges: [LngLat, LngLat][] = [];
    if (showPropertyBoundariesRef.current) {
      for (const f of propertyBoundariesRef.current.features) {
        const extracted = extractPolygonSnapGeometry(f.geometry.coordinates as LngLat[][]);
        vertices.push(...extracted.vertices);
        edges.push(...extracted.edges);
      }
    }

    const snapped = findSnapTarget(coord, (c) => map.project(c), { vertices, edges });
    return snapped ?? coord;
  }

  function updateDrawing(coords: [number, number][], hover: [number, number] | null) {
    const map = mapRef.current;
    if (!map) return;
    const src = map.getSource("drawing") as maplibregl.GeoJSONSource | undefined;
    if (!src) return;
    const line = hover && coords.length > 0 ? [...coords, hover] : coords;
    const features: GeoJSON.Feature[] = [];
    if (line.length >= 2) {
      features.push({ type: "Feature", geometry: { type: "LineString", coordinates: line }, properties: {} });
    }
    for (const c of coords) {
      features.push({ type: "Feature", geometry: { type: "Point", coordinates: c }, properties: {} });
    }
    src.setData({ type: "FeatureCollection", features });
  }

  function updateEditVertices(geometry: EditableFeature["geometry"]) {
    const map = mapRef.current;
    if (!map) return;
    const src = map.getSource("edit-vertices") as maplibregl.GeoJSONSource | undefined;
    if (!src) return;
    src.setData(buildEditVerticesGeoJson({ type: "Feature", id: "", geometry, properties: {} }));
  }

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const src = map.getSource("features") as maplibregl.GeoJSONSource | undefined;
    src?.setData(buildMapGeoJson(features, selectedId));
    const extruded = map.getSource("features-extruded") as maplibregl.GeoJSONSource | undefined;
    extruded?.setData(buildExtrudedFenceGeoJson(features, selectedId));
    const labels = map.getSource("feature-labels") as maplibregl.GeoJSONSource | undefined;
    labels?.setData(buildLabelGeoJson(features));
  }, [features, selectedId, ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const src = map.getSource("property-boundaries") as maplibregl.GeoJSONSource | undefined;
    src?.setData(propertyBoundaries);
  }, [propertyBoundaries, ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const visibility = showPropertyBoundaries ? "visible" : "none";
    for (const id of [
      "property-boundaries-fill",
      "property-boundaries-outline",
      "property-boundaries-label",
    ]) {
      if (map.getLayer(id)) map.setLayoutProperty(id, "visibility", visibility);
    }
  }, [showPropertyBoundaries, ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    if (map.getLayer("features-line")) {
      map.setLayoutProperty("features-line", "visibility", extrudeFences ? "none" : "visible");
    }
    if (map.getLayer("features-extrusion")) {
      map.setLayoutProperty("features-extrusion", "visibility", extrudeFences ? "visible" : "none");
    }
  }, [extrudeFences, ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const feature = selectedId ? features.find((f) => f.id === selectedId) ?? null : null;
    const src = map.getSource("edit-vertices") as maplibregl.GeoJSONSource | undefined;
    src?.setData(buildEditVerticesGeoJson(feature));
  }, [selectedId, features, ready]);

  useEffect(() => {
    function clearDrawingPreview() {
      drawCoordsRef.current = [];
      setDrawCoords([]);
      hoverCoordRef.current = null;
      setHoverCoord(null);
      updateDrawing([], null);
    }

    function onKey(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      const typing =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);

      if (e.key === "Enter") {
        if (typing) return;
        const drawing = drawingRef.current;
        if (drawing.tool !== "line") return;
        e.preventDefault();
        if (drawCoordsRef.current.length >= 2) {
          drawing.onFinishLine(drawCoordsRef.current);
        }
        clearDrawingPreview();
        return;
      }

      if (e.key === "Escape") {
        notePopupRef.current?.remove();
        notePopupRef.current = null;
        if (selectedIdRef.current) {
          onSelectRef.current(null);
          return;
        }
        clearDrawingPreview();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const liveLength = useMemo(() => {
    const line = hoverCoord && drawCoords.length > 0 ? [...drawCoords, hoverCoord] : drawCoords;
    if (line.length < 2) return 0;
    return calculatedLengthMetres(line);
  }, [drawCoords, hoverCoord]);

  return (
    <div className="relative h-full w-full">
      <div ref={containerRef} className="h-full w-full" />
      {drawing.tool === "line" && (
        <div className="pointer-events-none absolute left-1/2 top-4 -translate-x-1/2 rounded-full bg-teal-700 px-4 py-1.5 text-sm font-medium text-white shadow-lg">
          Tegner linje · Enter for å avslutte
          {drawCoords.length > 0 && (
            <span className="ml-2 rounded bg-white/20 px-2 py-0.5 font-mono">{formatMetres(liveLength)}</span>
          )}
        </div>
      )}
      {drawing.tool === "point" && (
        <div className="pointer-events-none absolute left-1/2 top-4 -translate-x-1/2 rounded-full bg-teal-700 px-4 py-1.5 text-sm font-medium text-white shadow-lg">
          Klikk for å plassere punkt
        </div>
      )}
      {selectedId && !drawing.tool && (
        <div className="pointer-events-none absolute left-1/2 top-4 -translate-x-1/2 rounded-full bg-slate-800 px-4 py-1.5 text-sm font-medium text-white shadow-lg">
          Redigerer · dra punktene · Esc for å avslutte
        </div>
      )}
    </div>
  );
}

function showFeaturePopup(
  map: MLMap,
  popupRef: MutableRefObject<maplibregl.Popup | null>,
  feature: EditableFeature,
  lngLat: [number, number],
) {
  const title = featureLabel(feature);
  const note =
    feature.geometry.type === "Point"
      ? typeof feature.properties.text === "string" ? feature.properties.text : undefined
      : typeof feature.properties.description === "string" ? feature.properties.description : undefined;
  const detail =
    feature.geometry.type === "LineString"
      ? formatMetres(calculatedLengthMetres(feature.geometry.coordinates))
      : undefined;
  popupRef.current?.remove();
  const parts: string[] = [`<strong>${escapeHtml(title)}</strong>`];
  if (detail) parts.push(`<div style="margin-top:4px;font-size:12px;color:#475569">${escapeHtml(detail)}</div>`);
  if (note) parts.push(`<div style="margin-top:6px;color:#334155;font-size:13px;line-height:1.4">${escapeHtml(note)}</div>`);
  popupRef.current = new maplibregl.Popup({ offset: 12, maxWidth: "280px" })
    .setLngLat(lngLat)
    .setHTML(`<div style="font-family:system-ui;padding:2px 0">${parts.join("")}</div>`)
    .addTo(map);
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string));
}

function featureEventId(f: { id?: string | number; properties?: Record<string, unknown> | null }): string | null {
  const propId = f.properties?.id;
  if (typeof propId === "string" && propId) return propId;
  if (typeof propId === "number") return String(propId);
  // promoteId should already expose the string id; ignore numeric 0 placeholders
  if (typeof f.id === "string" && f.id) return f.id;
  if (typeof f.id === "number" && f.id !== 0) return String(f.id);
  return null;
}

/** Prefer a non-selected feature when several overlap (shared corners / edit vertices). */
function pickFeatureId(
  features: Array<{ id?: string | number; properties?: Record<string, unknown> | null }> | undefined,
  selectedId: string | null,
): string | null {
  if (!features?.length) return null;
  const ids = features.map(featureEventId).filter((id): id is string => id != null);
  if (ids.length === 0) return null;
  return ids.find((id) => id !== selectedId) ?? ids[0];
}
