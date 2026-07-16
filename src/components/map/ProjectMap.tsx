import { useEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import maplibregl from "maplibre-gl";
import type { Map as MLMap, MapLayerMouseEvent, MapMouseEvent } from "maplibre-gl";
import { BASEMAPS, type BasemapId, colorForOwner } from "@/lib/mapConfig";
import { calculatedLengthMetres, officialLengthMetres, midpoint, formatMetres } from "@/lib/measurements";
import type {
  AnnotationCollection,
  FenceCollection,
  FenceFeature,
  ProjectConfig,
  TempFeature,
} from "@/types";

interface Props {
  project: ProjectConfig;
  fences: FenceCollection;
  annotations: AnnotationCollection;
  basemap: BasemapId;
  visibleLayers: Record<string, boolean>;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onViewChange?: (center: [number, number], zoom: number) => void;
  tempFeatures: TempFeature[];
  selectedTempId: string | null;
  onSelectTemp: (id: string | null) => void;
  onUpdateTempGeometry: (id: string, geometry: TempFeature["geometry"]) => void;
  onCopyToSketch: (fence: FenceFeature) => void;
  drawing: {
    active: boolean;
    tool: "line" | "point" | null;
    snap: boolean;
    onFinishLine: (coords: [number, number][]) => void;
    onAddPoint: (coord: [number, number]) => void;
  };
}

function buildFenceGeoJson(fences: FenceCollection): GeoJSON.FeatureCollection {
  return {
    type: "FeatureCollection",
    features: fences.features.map((f) => ({
      type: "Feature",
      id: f.id,
      geometry: f.geometry,
      properties: {
        ...f.properties,
        _color: colorForOwner(f.properties.responsibleProperty),
        _dashed: f.properties.status === "existing" ? 1 : f.properties.status === "optional" ? 2 : 0,
        _muted: f.properties.includeInQuote ? 0 : 1,
      },
    })),
  };
}

function buildLabelGeoJson(fences: FenceCollection): GeoJSON.FeatureCollection {
  return {
    type: "FeatureCollection",
    features: fences.features.map((f) => {
      const off = f.properties.lengthOverrideMetres;
      const len = typeof off === "number" ? off : calculatedLengthMetres(f.geometry.coordinates);
      const [x, y] = midpoint(f.geometry.coordinates);
      return {
        type: "Feature",
        id: `${f.id}-label`,
        geometry: { type: "Point", coordinates: [x, y] },
        properties: { label: `${f.properties.segmentNumber} · ${formatMetres(len)}` },
      };
    }),
  };
}

function buildEditVerticesGeoJson(feature: TempFeature | null): GeoJSON.FeatureCollection {
  if (!feature) return { type: "FeatureCollection", features: [] };
  if (feature.geometry.type === "Point") {
    return {
      type: "FeatureCollection",
      features: [{
        type: "Feature",
        id: "vertex-0",
        geometry: { type: "Point", coordinates: feature.geometry.coordinates },
        properties: { index: 0 },
      }],
    };
  }
  if (feature.geometry.type === "LineString") {
    return {
      type: "FeatureCollection",
      features: feature.geometry.coordinates.map((c, i) => ({
        type: "Feature",
        id: `vertex-${i}`,
        geometry: { type: "Point", coordinates: c },
        properties: { index: i },
      })),
    };
  }
  return { type: "FeatureCollection", features: [] };
}

export default function ProjectMap(props: Props) {
  const {
    project,
    fences,
    annotations,
    basemap,
    visibleLayers,
    selectedId,
    onSelect,
    onViewChange,
    tempFeatures,
    selectedTempId,
    onSelectTemp,
    onUpdateTempGeometry,
    onCopyToSketch,
    drawing,
  } = props;

  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MLMap | null>(null);
  const [ready, setReady] = useState(false);
  const drawCoordsRef = useRef<[number, number][]>([]);
  const [drawCoords, setDrawCoords] = useState<[number, number][]>([]);
  const hoverCoordRef = useRef<[number, number] | null>(null);
  const [hoverCoord, setHoverCoord] = useState<[number, number] | null>(null);

  // Refs so map handlers always read current props without re-registration
  const drawingRef = useRef(drawing);
  drawingRef.current = drawing;
  const fencesRef = useRef(fences);
  fencesRef.current = fences;
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;
  const onSelectTempRef = useRef(onSelectTemp);
  onSelectTempRef.current = onSelectTemp;
  const onUpdateTempGeometryRef = useRef(onUpdateTempGeometry);
  onUpdateTempGeometryRef.current = onUpdateTempGeometry;
  const tempFeaturesRef = useRef(tempFeatures);
  tempFeaturesRef.current = tempFeatures;
  const selectedTempIdRef = useRef(selectedTempId);
  selectedTempIdRef.current = selectedTempId;

  const dragVertexRef = useRef<{ featureId: string; index: number } | null>(null);
  const notePopupRef = useRef<maplibregl.Popup | null>(null);

  // Initialize map once
  useEffect(() => {
    if (!containerRef.current) return;
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: BASEMAPS[basemap].style,
      center: project.map.center,
      zoom: project.map.zoom,
      minZoom: project.map.minZoom,
      maxZoom: project.map.maxZoom,
    });
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
    map.addControl(new maplibregl.ScaleControl({ unit: "metric" }), "bottom-left");
    mapRef.current = map;

    map.on("load", () => {
      setReady(true);
      addSourcesAndLayers(map);
    });
    map.on("moveend", () => {
      const c = map.getCenter();
      onViewChange?.([c.lng, c.lat], map.getZoom());
    });
    return () => {
      map.remove();
      mapRef.current = null;
      setReady(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Switch basemap by rebuilding style, then re-add layers
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    map.setStyle(BASEMAPS[basemap].style);
    map.once("styledata", () => addSourcesAndLayers(map));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [basemap]);

  // Stable layer-specific handler refs (re-attached after style rebuild)
  const fenceClickHandlerRef = useRef<((e: MapLayerMouseEvent) => void) | null>(null);
  const annotationClickHandlerRef = useRef<((e: MapLayerMouseEvent) => void) | null>(null);
  const tempClickHandlerRef = useRef<((e: MapLayerMouseEvent) => void) | null>(null);
  const tempPointClickHandlerRef = useRef<((e: MapLayerMouseEvent) => void) | null>(null);
  const vertexDownHandlerRef = useRef<((e: MapLayerMouseEvent) => void) | null>(null);

  function addSourcesAndLayers(map: MLMap) {
    // Fences
    map.addSource("fences", { type: "geojson", data: buildFenceGeoJson(fencesRef.current), promoteId: "id" });
    map.addLayer({
      id: "fences-line",
      type: "line",
      source: "fences",
      paint: {
        "line-color": ["get", "_color"],
        "line-width": ["case", ["boolean", ["feature-state", "selected"], false], 6, 4],
        "line-opacity": ["case", ["==", ["get", "_muted"], 1], 0.45, 1],
        "line-dasharray": [
          "case",
          ["==", ["get", "_dashed"], 1], ["literal", [2, 2]],
          ["==", ["get", "_dashed"], 2], ["literal", [1, 2]],
          ["literal", [1, 0]],
        ] as unknown as maplibregl.DataDrivenPropertyValueSpecification<number[]>,
      },
    });
    map.addSource("fence-labels", { type: "geojson", data: buildLabelGeoJson(fencesRef.current) });
    map.addLayer({
      id: "fence-labels",
      type: "symbol",
      source: "fence-labels",
      layout: {
        "text-field": ["get", "label"],
        "text-size": 12,
        "text-font": ["Noto Sans Regular"],
        "text-allow-overlap": false,
      },
      paint: {
        "text-color": "#0f172a",
        "text-halo-color": "#ffffff",
        "text-halo-width": 2,
      },
    });

    // Annotations
    map.addSource("annotations", { type: "geojson", data: annotations });
    map.addLayer({
      id: "annotations-circle",
      type: "circle",
      source: "annotations",
      paint: {
        "circle-radius": 8,
        "circle-color": [
          "match",
          ["get", "importance"],
          "high", "#dc2626",
          "medium", "#d97706",
          "#0891b2",
        ],
        "circle-stroke-color": "#ffffff",
        "circle-stroke-width": 2,
      },
    });

    // Temp
    map.addSource("temp", {
      type: "geojson",
      data: { type: "FeatureCollection", features: tempFeaturesRef.current as GeoJSON.Feature[] },
    });
    map.addLayer({
      id: "temp-line",
      type: "line",
      source: "temp",
      filter: ["==", ["geometry-type"], "LineString"],
      paint: {
        "line-color": "#e11d48",
        "line-width": ["case", ["==", ["get", "_selected"], 1], 5, 3],
        "line-dasharray": [1, 1],
      },
    });
    map.addLayer({
      id: "temp-point",
      type: "circle",
      source: "temp",
      filter: ["==", ["geometry-type"], "Point"],
      paint: { "circle-radius": 7, "circle-color": "#e11d48", "circle-stroke-color": "#fff", "circle-stroke-width": 2 },
    });

    // Draw-in-progress
    map.addSource("drawing", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
    map.addLayer({
      id: "drawing-line",
      type: "line",
      source: "drawing",
      filter: ["==", ["geometry-type"], "LineString"],
      paint: { "line-color": "#e11d48", "line-width": 3 },
    });
    map.addLayer({
      id: "drawing-points",
      type: "circle",
      source: "drawing",
      filter: ["==", ["geometry-type"], "Point"],
      paint: { "circle-radius": 5, "circle-color": "#ffffff", "circle-stroke-color": "#e11d48", "circle-stroke-width": 2 },
    });

    // Edit vertices for selected temp line
    map.addSource("edit-vertices", { type: "geojson", data: buildEditVerticesGeoJson(null) });
    map.addLayer({
      id: "edit-vertices",
      type: "circle",
      source: "edit-vertices",
      paint: {
        "circle-radius": 8,
        "circle-color": "#ffffff",
        "circle-stroke-color": "#e11d48",
        "circle-stroke-width": 3,
      },
    });

    applyLayerVisibility(map);
    applySelection(map);
    attachLayerHandlers(map);
  }

  function attachLayerHandlers(map: MLMap) {
    if (fenceClickHandlerRef.current) map.off("click", "fences-line", fenceClickHandlerRef.current);
    fenceClickHandlerRef.current = (e) => {
      if (drawingRef.current.active) return;
      const f = e.features?.[0];
      if (f?.id == null) return;
      const id = String(f.id);
      const fence = fencesRef.current.features.find((x) => x.id === id);
      if (fence) {
        showMapNotePopup(map, notePopupRef, [e.lngLat.lng, e.lngLat.lat], {
          title: fence.properties.name,
          subtitle: `Segment ${fence.properties.segmentNumber} · ${fence.properties.responsibleProperty}`,
          note: fence.properties.description || undefined,
        });
      }
      onSelectRef.current(id);
    };
    map.on("click", "fences-line", fenceClickHandlerRef.current);
    map.on("mouseenter", "fences-line", () => (map.getCanvas().style.cursor = "pointer"));
    map.on("mouseleave", "fences-line", () => (map.getCanvas().style.cursor = ""));

    if (annotationClickHandlerRef.current) map.off("click", "annotations-circle", annotationClickHandlerRef.current);
    annotationClickHandlerRef.current = (e) => {
      const f = e.features?.[0];
      if (!f) return;
      const p = f.properties as { title: string; text: string };
      showMapNotePopup(map, notePopupRef, (f.geometry as GeoJSON.Point).coordinates as [number, number], {
        title: p.title,
        note: p.text,
      });
    };
    map.on("click", "annotations-circle", annotationClickHandlerRef.current);
    map.on("mouseenter", "annotations-circle", () => (map.getCanvas().style.cursor = "pointer"));
    map.on("mouseleave", "annotations-circle", () => (map.getCanvas().style.cursor = ""));

    if (tempClickHandlerRef.current) map.off("click", "temp-line", tempClickHandlerRef.current);
    tempClickHandlerRef.current = (e) => {
      if (drawingRef.current.active && drawingRef.current.tool !== "point") return;
      const f = e.features?.[0];
      if (f?.id == null) return;
      e.preventDefault();
      const id = String(f.id);
      const feature = tempFeaturesRef.current.find((x) => x.id === id);
      if (feature) showTempFeaturePopup(map, notePopupRef, feature, [e.lngLat.lng, e.lngLat.lat]);
      onSelectTempRef.current(id);
    };
    map.on("click", "temp-line", tempClickHandlerRef.current);
    map.on("mouseenter", "temp-line", () => (map.getCanvas().style.cursor = "pointer"));
    map.on("mouseleave", "temp-line", () => (map.getCanvas().style.cursor = ""));

    if (tempPointClickHandlerRef.current) map.off("click", "temp-point", tempPointClickHandlerRef.current);
    tempPointClickHandlerRef.current = (e) => {
      const f = e.features?.[0];
      if (f?.id == null) return;
      e.preventDefault();
      const id = String(f.id);
      const feature = tempFeaturesRef.current.find((x) => x.id === id);
      if (feature) showTempFeaturePopup(map, notePopupRef, feature, [e.lngLat.lng, e.lngLat.lat]);
      onSelectTempRef.current(id);
    };
    map.on("click", "temp-point", tempPointClickHandlerRef.current);
    map.on("mouseenter", "temp-point", () => (map.getCanvas().style.cursor = "pointer"));
    map.on("mouseleave", "temp-point", () => (map.getCanvas().style.cursor = ""));

    if (vertexDownHandlerRef.current) map.off("mousedown", "edit-vertices", vertexDownHandlerRef.current);
    vertexDownHandlerRef.current = (e) => {
      e.preventDefault();
      const f = e.features?.[0];
      if (!f) return;
      const index = (f.properties as { index: number }).index;
      const featureId = selectedTempIdRef.current;
      if (featureId == null) return;
      dragVertexRef.current = { featureId, index };
      map.dragPan.disable();
      map.getCanvas().style.cursor = "grabbing";
    };
    map.on("mousedown", "edit-vertices", vertexDownHandlerRef.current);
    map.on("mouseenter", "edit-vertices", () => (map.getCanvas().style.cursor = "grab"));
    map.on("mouseleave", "edit-vertices", () => (map.getCanvas().style.cursor = ""));
  }

  // Global drawing + vertex-drag handlers (registered once, read from refs)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;

    function handleMapClick(e: MapMouseEvent) {
      const drawing = drawingRef.current;
      if (!drawing.active) return;
      const coord: [number, number] = maybeSnap([e.lngLat.lng, e.lngLat.lat]);
      if (drawing.tool === "point") {
        drawing.onAddPoint(coord);
        return;
      }
      if (drawing.tool === "line") {
        const next = [...drawCoordsRef.current, coord];
        drawCoordsRef.current = next;
        setDrawCoords(next);
        updateDrawing(next, hoverCoordRef.current);
      }
    }

    function handleMapMove(e: MapMouseEvent) {
      const drag = dragVertexRef.current;
      if (drag) {
        const feature = tempFeaturesRef.current.find((f) => f.id === drag.featureId);
        if (feature?.geometry.type === "LineString") {
          const coords = feature.geometry.coordinates.map((c) => [...c] as [number, number]);
          coords[drag.index] = [e.lngLat.lng, e.lngLat.lat];
          const geometry = { type: "LineString" as const, coordinates: coords };
          onUpdateTempGeometryRef.current(drag.featureId, geometry);
          updateEditVertices(geometry);
        } else if (feature?.geometry.type === "Point") {
          const geometry = { type: "Point" as const, coordinates: [e.lngLat.lng, e.lngLat.lat] };
          onUpdateTempGeometryRef.current(drag.featureId, geometry);
          updateEditVertices(geometry);
        }
        return;
      }

      const drawing = drawingRef.current;
      if (!drawing.active || drawing.tool !== "line") return;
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
      if (!drawing.active || drawing.tool !== "line") return;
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
    const px = map.project(coord);
    let best: { d: number; c: [number, number] } | null = null;
    for (const f of fencesRef.current.features) {
      for (const c of f.geometry.coordinates) {
        const p = map.project(c as [number, number]);
        const d = Math.hypot(p.x - px.x, p.y - px.y);
        if (d < 14 && (!best || d < best.d)) best = { d, c: c as [number, number] };
      }
    }
    return best ? best.c : coord;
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

  function updateEditVertices(geometry: TempFeature["geometry"]) {
    const map = mapRef.current;
    if (!map) return;
    const src = map.getSource("edit-vertices") as maplibregl.GeoJSONSource | undefined;
    if (!src) return;
    if (geometry.type === "Point") {
      src.setData({
        type: "FeatureCollection",
        features: [{
          type: "Feature",
          id: "vertex-0",
          geometry: { type: "Point", coordinates: geometry.coordinates },
          properties: { index: 0 },
        }],
      });
      return;
    }
    src.setData({
      type: "FeatureCollection",
      features: geometry.coordinates.map((c, i) => ({
        type: "Feature",
        id: `vertex-${i}`,
        geometry: { type: "Point", coordinates: c },
        properties: { index: i },
      })),
    });
  }

  // Layer visibility
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    applyLayerVisibility(map);
  }, [visibleLayers, ready]);

  function applyLayerVisibility(map: MLMap) {
    const vis = (id: string, v: boolean) => {
      if (map.getLayer(id)) map.setLayoutProperty(id, "visibility", v ? "visible" : "none");
    };
    vis("fences-line", visibleLayers.fences);
    vis("fence-labels", visibleLayers.fences);
    vis("annotations-circle", visibleLayers.annotations);
    vis("temp-line", visibleLayers.temp);
    vis("temp-point", visibleLayers.temp);
    vis("edit-vertices", visibleLayers.temp);
  }

  // Selection
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    applySelection(map);
  }, [selectedId, ready, fences]);

  function applySelection(map: MLMap) {
    fences.features.forEach((f) => {
      map.setFeatureState({ source: "fences", id: f.id }, { selected: f.id === selectedId });
    });
    if (selectedId) {
      const f = fences.features.find((x) => x.id === selectedId);
      if (f) {
        const bounds = f.geometry.coordinates.reduce(
          (b, c) => b.extend(c as [number, number]),
          new maplibregl.LngLatBounds(f.geometry.coordinates[0] as [number, number], f.geometry.coordinates[0] as [number, number]),
        );
        map.fitBounds(bounds, { padding: 120, maxZoom: 20, duration: 500 });
      }
    }
  }

  // Update temp source with selection highlight
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const src = map.getSource("temp") as maplibregl.GeoJSONSource | undefined;
    src?.setData({
      type: "FeatureCollection",
      features: tempFeatures.map((f) => ({
        ...f,
        properties: { ...f.properties, _selected: f.id === selectedTempId ? 1 : 0 },
      })) as GeoJSON.Feature[],
    });
  }, [tempFeatures, selectedTempId, ready]);

  // Update edit vertices when selection changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const feature = selectedTempId ? tempFeatures.find((f) => f.id === selectedTempId) ?? null : null;
    const src = map.getSource("edit-vertices") as maplibregl.GeoJSONSource | undefined;
    src?.setData(buildEditVerticesGeoJson(feature));
  }, [selectedTempId, tempFeatures, ready]);

  // Cancel drawing on Esc
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        notePopupRef.current?.remove();
        notePopupRef.current = null;
        if (selectedTempIdRef.current) {
          onSelectTempRef.current(null);
          return;
        }
        drawCoordsRef.current = [];
        setDrawCoords([]);
        hoverCoordRef.current = null;
        setHoverCoord(null);
        const map = mapRef.current;
        if (map) {
          const src = map.getSource("drawing") as maplibregl.GeoJSONSource | undefined;
          src?.setData({ type: "FeatureCollection", features: [] });
        }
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

  const selectedFeature = selectedId ? fences.features.find((f) => f.id === selectedId) : undefined;

  return (
    <div className="relative h-full w-full">
      <div ref={containerRef} className="h-full w-full" />
      {drawing.active && (
        <div className="pointer-events-none absolute left-1/2 top-4 -translate-x-1/2 rounded-full bg-rose-600 px-4 py-1.5 text-sm font-medium text-white shadow-lg">
          Skisselag aktivt · dobbelklikk for å avslutte linje
          {drawing.tool === "line" && drawCoords.length > 0 && (
            <span className="ml-2 rounded bg-white/20 px-2 py-0.5 font-mono">
              {formatMetres(liveLength)}
            </span>
          )}
        </div>
      )}
      {selectedTempId && (
        <div className="pointer-events-none absolute left-1/2 top-4 -translate-x-1/2 rounded-full bg-slate-800 px-4 py-1.5 text-sm font-medium text-white shadow-lg">
          {tempFeatures.find((f) => f.id === selectedTempId)?.geometry.type === "Point"
            ? "Redigerer punktnotat · dra for å flytte · Esc for å avslutte"
            : "Redigerer skisse · dra punktene for å flytte · Esc for å avslutte"}
        </div>
      )}
      {selectedFeature && (
        <SegmentPopupCard
          feature={selectedFeature}
          onClose={() => {
            notePopupRef.current?.remove();
            notePopupRef.current = null;
            onSelect(null);
          }}
          onCopyToSketch={() => onCopyToSketch(selectedFeature)}
        />
      )}
    </div>
  );
}

function SegmentPopupCard({
  feature,
  onClose,
  onCopyToSketch,
}: {
  feature: FenceFeature;
  onClose: () => void;
  onCopyToSketch: () => void;
}) {
  const calc = calculatedLengthMetres(feature.geometry.coordinates);
  const off = feature.properties.lengthOverrideMetres;
  const official = officialLengthMetres(feature);
  return (
    <div className="no-print absolute bottom-4 left-4 right-4 z-10 max-w-md rounded-xl border border-slate-200 bg-white/95 p-4 shadow-xl backdrop-blur md:right-auto">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Segment {feature.properties.segmentNumber}
          </div>
          <h3 className="mt-0.5 text-lg font-semibold text-slate-900">{feature.properties.name}</h3>
        </div>
        <button
          onClick={onClose}
          aria-label="Lukk"
          className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
        >
          ✕
        </button>
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
        <dt className="text-slate-500">Offisiell lengde</dt>
        <dd className="font-medium">{formatMetres(official)}{off != null && <span className="ml-1 text-xs text-slate-400">(overstyrt)</span>}</dd>
        <dt className="text-slate-500">Kartberegnet</dt>
        <dd>{formatMetres(calc)}</dd>
        <dt className="text-slate-500">Eiendom</dt>
        <dd>{feature.properties.ownerGroup}</dd>
        <dt className="text-slate-500">Ansvarlig</dt>
        <dd>{feature.properties.responsibleProperty}</dd>
        <dt className="text-slate-500">Type</dt>
        <dd>{feature.properties.fenceType}</dd>
        <dt className="text-slate-500">Høyde</dt>
        <dd>{feature.properties.heightCm} cm</dd>
        <dt className="text-slate-500">Fundament</dt>
        <dd>{feature.properties.foundationType}</dd>
        <dt className="text-slate-500">Lys</dt>
        <dd>{feature.properties.lighting ? "Ja" : "Nei"}</dd>
        <dt className="text-slate-500">Status</dt>
        <dd>{statusLabel(feature.properties.status)}</dd>
        <dt className="text-slate-500">Med i tilbud</dt>
        <dd>{feature.properties.includeInQuote ? "Ja" : "Nei"}</dd>
      </dl>
      {feature.properties.description && (
        <p className="mt-3 rounded-md bg-slate-50 p-2 text-sm text-slate-700">{feature.properties.description}</p>
      )}
      <button
        onClick={onCopyToSketch}
        className="mt-3 w-full rounded-md border border-rose-300 bg-rose-50 px-3 py-2 text-sm font-medium text-rose-800 hover:bg-rose-100"
      >
        Kopier til skisselag
      </button>
    </div>
  );
}

function statusLabel(s: string) {
  return s === "existing" ? "Eksisterende" : s === "optional" ? "Valgfri" : "Foreslått";
}

function showTempFeaturePopup(
  map: MLMap,
  popupRef: MutableRefObject<maplibregl.Popup | null>,
  feature: TempFeature,
  lngLat: [number, number],
) {
  const p = feature.properties;
  const detail =
    feature.geometry.type === "LineString"
      ? formatMetres(calculatedLengthMetres(feature.geometry.coordinates))
      : undefined;
  showMapNotePopup(map, popupRef, lngLat, {
    title: p.name ?? (feature.geometry.type === "Point" ? "Punktnotat" : "Skisselinje"),
    subtitle: p.relatedProperty,
    detail,
    note: p.note,
  });
}

function showMapNotePopup(
  map: MLMap,
  popupRef: MutableRefObject<maplibregl.Popup | null>,
  lngLat: [number, number],
  options: { title: string; subtitle?: string; detail?: string; note?: string },
) {
  popupRef.current?.remove();
  const parts: string[] = [`<strong>${escapeHtml(options.title)}</strong>`];
  if (options.subtitle) {
    parts.push(`<div style="margin-top:2px;font-size:11px;color:#64748b">${escapeHtml(options.subtitle)}</div>`);
  }
  if (options.detail) {
    parts.push(`<div style="margin-top:4px;font-size:12px;color:#475569">${escapeHtml(options.detail)}</div>`);
  }
  if (options.note) {
    parts.push(`<div style="margin-top:6px;color:#334155;font-size:13px;line-height:1.4">${escapeHtml(options.note)}</div>`);
  }
  popupRef.current = new maplibregl.Popup({ offset: 12, maxWidth: "280px" })
    .setLngLat(lngLat)
    .setHTML(`<div style="font-family:system-ui;padding:2px 0">${parts.join("")}</div>`)
    .addTo(map);
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string));
}
