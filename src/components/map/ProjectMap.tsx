import { useEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import maplibregl from "maplibre-gl";
import type { Map as MLMap, MapLayerMouseEvent, MapMouseEvent } from "maplibre-gl";
import { BASEMAPS, type BasemapId } from "@/lib/mapConfig";
import { calculatedLengthMetres, formatMetres } from "@/lib/measurements";
import {
  buildEditVerticesGeoJson,
  buildLabelGeoJson,
  buildMapGeoJson,
  featureLabel,
} from "@/lib/featureHelpers";
import type { EditableFeature, ProjectConfig } from "@/types";

interface Props {
  project: ProjectConfig;
  features: EditableFeature[];
  basemap: BasemapId;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onViewChange?: (center: [number, number], zoom: number) => void;
  onUpdateGeometry: (id: string, geometry: EditableFeature["geometry"]) => void;
  drawing: {
    tool: "line" | "point" | null;
    snap: boolean;
    onFinishLine: (coords: [number, number][]) => void;
    onAddPoint: (coord: [number, number]) => void;
  };
}

export default function ProjectMap(props: Props) {
  const { project, features, basemap, selectedId, onSelect, onViewChange, onUpdateGeometry, drawing } = props;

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
  const selectedIdRef = useRef(selectedId);
  selectedIdRef.current = selectedId;

  const dragVertexRef = useRef<{ featureId: string; index: number } | null>(null);
  const notePopupRef = useRef<maplibregl.Popup | null>(null);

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

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    map.setStyle(BASEMAPS[basemap].style);
    map.once("styledata", () => addSourcesAndLayers(map));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [basemap]);

  const lineClickHandlerRef = useRef<((e: MapLayerMouseEvent) => void) | null>(null);
  const pointClickHandlerRef = useRef<((e: MapLayerMouseEvent) => void) | null>(null);
  const vertexDownHandlerRef = useRef<((e: MapLayerMouseEvent) => void) | null>(null);

  function addSourcesAndLayers(map: MLMap) {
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
      paint: {
        "line-color": ["get", "_color"],
        "line-width": ["case", ["==", ["get", "_selected"], 1], 6, 4],
        "line-opacity": ["case", ["==", ["get", "_muted"], 1], 0.45, 1],
        "line-dasharray": [
          "case",
          ["==", ["get", "_dashed"], 1], ["literal", [2, 2]],
          ["==", ["get", "_dashed"], 2], ["literal", [1, 2]],
          ["literal", [1, 0]],
        ] as unknown as maplibregl.DataDrivenPropertyValueSpecification<number[]>,
      },
    });

    map.addSource("feature-labels", { type: "geojson", data: buildLabelGeoJson(featuresRef.current) });
    map.addLayer({
      id: "feature-labels",
      type: "symbol",
      source: "feature-labels",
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

    map.addLayer({
      id: "features-point",
      type: "circle",
      source: "features",
      filter: ["==", ["get", "_geomType"], "point"],
      paint: {
        "circle-radius": ["case", ["==", ["get", "_selected"], 1], 10, 8],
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

    map.addSource("drawing", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
    map.addLayer({
      id: "drawing-line",
      type: "line",
      source: "drawing",
      filter: ["==", ["geometry-type"], "LineString"],
      paint: { "line-color": "#0d9488", "line-width": 3 },
    });
    map.addLayer({
      id: "drawing-points",
      type: "circle",
      source: "drawing",
      filter: ["==", ["geometry-type"], "Point"],
      paint: { "circle-radius": 5, "circle-color": "#ffffff", "circle-stroke-color": "#0d9488", "circle-stroke-width": 2 },
    });

    map.addSource("edit-vertices", { type: "geojson", data: buildEditVerticesGeoJson(null) });
    map.addLayer({
      id: "edit-vertices",
      type: "circle",
      source: "edit-vertices",
      paint: {
        "circle-radius": 8,
        "circle-color": "#ffffff",
        "circle-stroke-color": "#0d9488",
        "circle-stroke-width": 3,
      },
    });

    attachLayerHandlers(map);
  }

  function attachLayerHandlers(map: MLMap) {
    if (lineClickHandlerRef.current) map.off("click", "features-line", lineClickHandlerRef.current);
    lineClickHandlerRef.current = (e) => {
      if (drawingRef.current.tool === "line") return;
      const f = e.features?.[0];
      if (f?.id == null) return;
      e.preventDefault();
      const id = String(f.id);
      const feature = featuresRef.current.find((x) => x.id === id);
      if (feature) showFeaturePopup(map, notePopupRef, feature, [e.lngLat.lng, e.lngLat.lat]);
      onSelectRef.current(id);
    };
    map.on("click", "features-line", lineClickHandlerRef.current);
    map.on("mouseenter", "features-line", () => (map.getCanvas().style.cursor = "pointer"));
    map.on("mouseleave", "features-line", () => (map.getCanvas().style.cursor = ""));

    if (pointClickHandlerRef.current) map.off("click", "features-point", pointClickHandlerRef.current);
    pointClickHandlerRef.current = (e) => {
      if (drawingRef.current.tool === "line") return;
      const f = e.features?.[0];
      if (f?.id == null) return;
      e.preventDefault();
      const id = String(f.id);
      const feature = featuresRef.current.find((x) => x.id === id);
      if (feature) showFeaturePopup(map, notePopupRef, feature, [e.lngLat.lng, e.lngLat.lat]);
      onSelectRef.current(id);
    };
    map.on("click", "features-point", pointClickHandlerRef.current);
    map.on("mouseenter", "features-point", () => (map.getCanvas().style.cursor = "pointer"));
    map.on("mouseleave", "features-point", () => (map.getCanvas().style.cursor = ""));

    if (vertexDownHandlerRef.current) map.off("mousedown", "edit-vertices", vertexDownHandlerRef.current);
    vertexDownHandlerRef.current = (e) => {
      e.preventDefault();
      const f = e.features?.[0];
      if (!f) return;
      const index = (f.properties as { index: number }).index;
      const featureId = selectedIdRef.current;
      if (featureId == null) return;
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
    const px = map.project(coord);
    let best: { d: number; c: [number, number] } | null = null;
    for (const f of featuresRef.current) {
      const coords =
        f.geometry.type === "LineString"
          ? f.geometry.coordinates
          : f.geometry.type === "Point"
            ? [f.geometry.coordinates]
            : [];
      for (const c of coords) {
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
    const labels = map.getSource("feature-labels") as maplibregl.GeoJSONSource | undefined;
    labels?.setData(buildLabelGeoJson(features));
  }, [features, selectedId, ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const feature = selectedId ? features.find((f) => f.id === selectedId) ?? null : null;
    const src = map.getSource("edit-vertices") as maplibregl.GeoJSONSource | undefined;
    src?.setData(buildEditVerticesGeoJson(feature));
  }, [selectedId, features, ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready || !selectedId) return;
    const f = features.find((x) => x.id === selectedId);
    if (!f || f.geometry.type !== "LineString") return;
    const bounds = f.geometry.coordinates.reduce(
      (b, c) => b.extend(c as [number, number]),
      new maplibregl.LngLatBounds(f.geometry.coordinates[0] as [number, number], f.geometry.coordinates[0] as [number, number]),
    );
    map.fitBounds(bounds, { padding: 120, maxZoom: 20, duration: 500 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        notePopupRef.current?.remove();
        notePopupRef.current = null;
        if (selectedIdRef.current) {
          onSelectRef.current(null);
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

  return (
    <div className="relative h-full w-full">
      <div ref={containerRef} className="h-full w-full" />
      {drawing.tool === "line" && (
        <div className="pointer-events-none absolute left-1/2 top-4 -translate-x-1/2 rounded-full bg-teal-700 px-4 py-1.5 text-sm font-medium text-white shadow-lg">
          Tegner linje · dobbelklikk for å avslutte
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
