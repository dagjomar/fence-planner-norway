import { useEffect, useMemo, useRef, useState } from "react";
import maplibregl from "maplibre-gl";
import type { Map as MLMap, MapMouseEvent } from "maplibre-gl";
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
  properties: GeoJSON.FeatureCollection;
  basemap: BasemapId;
  visibleLayers: Record<string, boolean>;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onViewChange?: (center: [number, number], zoom: number) => void;
  tempFeatures: TempFeature[];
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

export default function ProjectMap(props: Props) {
  const {
    project,
    fences,
    annotations,
    properties,
    basemap,
    visibleLayers,
    selectedId,
    onSelect,
    onViewChange,
    tempFeatures,
    drawing,
  } = props;

  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MLMap | null>(null);
  const [ready, setReady] = useState(false);
  const drawCoordsRef = useRef<[number, number][]>([]);
  const [drawCoords, setDrawCoords] = useState<[number, number][]>([]);
  const [hoverCoord, setHoverCoord] = useState<[number, number] | null>(null);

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

  function addSourcesAndLayers(map: MLMap) {
    // Properties
    if (!map.getSource("properties")) {
      map.addSource("properties", { type: "geojson", data: properties });
      map.addLayer({
        id: "properties-fill",
        type: "fill",
        source: "properties",
        paint: { "fill-color": "#94a3b8", "fill-opacity": 0.08 },
      });
      map.addLayer({
        id: "properties-line",
        type: "line",
        source: "properties",
        paint: { "line-color": "#64748b", "line-width": 1, "line-dasharray": [2, 2] },
      });
      map.addLayer({
        id: "properties-label",
        type: "symbol",
        source: "properties",
        layout: {
          "text-field": ["get", "address"],
          "text-size": 11,
          "text-offset": [0, 0.6],
        },
        paint: {
          "text-color": "#334155",
          "text-halo-color": "#ffffff",
          "text-halo-width": 1.4,
        },
      });
    }

    // Fences
    map.addSource("fences", { type: "geojson", data: buildFenceGeoJson(fences), promoteId: "id" });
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
    map.addSource("fence-labels", { type: "geojson", data: buildLabelGeoJson(fences) });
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
    map.addSource("temp", { type: "geojson", data: { type: "FeatureCollection", features: tempFeatures as GeoJSON.Feature[] } });
    map.addLayer({
      id: "temp-line",
      type: "line",
      source: "temp",
      filter: ["==", ["geometry-type"], "LineString"],
      paint: { "line-color": "#e11d48", "line-width": 3, "line-dasharray": [1, 1] },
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

    applyLayerVisibility(map);
    applySelection(map);

    // Click handlers on fences
    map.on("click", "fences-line", (e) => {
      const f = e.features?.[0];
      if (f?.id != null) onSelect(String(f.id));
    });
    map.on("mouseenter", "fences-line", () => (map.getCanvas().style.cursor = "pointer"));
    map.on("mouseleave", "fences-line", () => (map.getCanvas().style.cursor = ""));

    // Annotation popups
    map.on("click", "annotations-circle", (e) => {
      const f = e.features?.[0];
      if (!f) return;
      const p = f.properties as { title: string; text: string };
      new maplibregl.Popup({ offset: 12 })
        .setLngLat((f.geometry as GeoJSON.Point).coordinates as [number, number])
        .setHTML(
          `<div style="font-family:system-ui;max-width:260px"><strong>${escapeHtml(p.title)}</strong><div style="margin-top:4px;color:#334155;font-size:13px">${escapeHtml(p.text)}</div></div>`,
        )
        .addTo(map);
    });
    map.on("mouseenter", "annotations-circle", () => (map.getCanvas().style.cursor = "pointer"));
    map.on("mouseleave", "annotations-circle", () => (map.getCanvas().style.cursor = ""));

    // Drawing click handler
    map.on("click", handleMapClick);
    map.on("mousemove", handleMapMove);
    map.on("dblclick", handleDblClick);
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
    vis("properties-fill", visibleLayers.properties);
    vis("properties-line", visibleLayers.properties);
    vis("properties-label", visibleLayers.properties);
    vis("annotations-circle", visibleLayers.annotations);
    vis("temp-line", visibleLayers.temp);
    vis("temp-point", visibleLayers.temp);
  }

  // Selection
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    applySelection(map);
  }, [selectedId, ready]);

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

  // Update temp source
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const src = map.getSource("temp") as maplibregl.GeoJSONSource | undefined;
    src?.setData({ type: "FeatureCollection", features: tempFeatures as GeoJSON.Feature[] });
  }, [tempFeatures, ready]);

  // Drawing interactions
  function handleMapClick(e: MapMouseEvent) {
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
      updateDrawing(next, hoverCoord);
    }
  }
  function handleMapMove(e: MapMouseEvent) {
    if (!drawing.active || drawing.tool !== "line") return;
    const c: [number, number] = maybeSnap([e.lngLat.lng, e.lngLat.lat]);
    setHoverCoord(c);
    updateDrawing(drawCoordsRef.current, c);
  }
  function handleDblClick(e: MapMouseEvent) {
    if (!drawing.active || drawing.tool !== "line") return;
    e.preventDefault();
    if (drawCoordsRef.current.length >= 2) {
      drawing.onFinishLine(drawCoordsRef.current);
    }
    drawCoordsRef.current = [];
    setDrawCoords([]);
    setHoverCoord(null);
    updateDrawing([], null);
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

  function maybeSnap(coord: [number, number]): [number, number] {
    if (!drawing.snap) return coord;
    const map = mapRef.current;
    if (!map) return coord;
    const px = map.project(coord);
    let best: { d: number; c: [number, number] } | null = null;
    for (const f of fences.features) {
      for (const c of f.geometry.coordinates) {
        const p = map.project(c as [number, number]);
        const d = Math.hypot(p.x - px.x, p.y - px.y);
        if (d < 14 && (!best || d < best.d)) best = { d, c: c as [number, number] };
      }
    }
    return best ? best.c : coord;
  }

  // Cancel drawing on Esc
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        drawCoordsRef.current = [];
        setDrawCoords([]);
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
      <div ref={containerRef} className="absolute inset-0" />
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
      {selectedId && (
        <SegmentPopupCard
          feature={fences.features.find((f) => f.id === selectedId)!}
          onClose={() => onSelect(null)}
        />
      )}
    </div>
  );
}

function SegmentPopupCard({ feature, onClose }: { feature: FenceFeature; onClose: () => void }) {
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
    </div>
  );
}

function statusLabel(s: string) {
  return s === "existing" ? "Eksisterende" : s === "optional" ? "Valgfri" : "Foreslått";
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string));
}
