import type { EditableFeature } from "@/types";
import { calculatedLengthMetres, formatMetres } from "@/lib/measurements";
import { colorForOwner } from "@/lib/mapConfig";

let counter = 0;
function nextId(prefix: string) {
  counter += 1;
  return `${prefix}-${Date.now()}-${counter}`;
}

export function isLineFeature(f: EditableFeature): f is EditableFeature & {
  geometry: { type: "LineString"; coordinates: [number, number][] };
} {
  return f.geometry.type === "LineString";
}

export function isPointFeature(f: EditableFeature): f is EditableFeature & {
  geometry: { type: "Point"; coordinates: [number, number] };
} {
  return f.geometry.type === "Point";
}

export function featureLabel(f: EditableFeature): string {
  if (isLineFeature(f)) {
    const name = f.properties.name;
    const seg = f.properties.segmentNumber;
    if (typeof name === "string" && name) return name;
    if (typeof seg === "string" && seg) return `Segment ${seg}`;
    return f.id;
  }
  const title = f.properties.title;
  if (typeof title === "string" && title) return title;
  return f.id;
}

export function featureDetail(f: EditableFeature): string | undefined {
  if (isLineFeature(f)) {
    return formatMetres(calculatedLengthMetres(f.geometry.coordinates));
  }
  const text = f.properties.text;
  if (typeof text === "string" && text) return text.slice(0, 40) + (text.length > 40 ? "…" : "");
  return undefined;
}

export function featureTypeIcon(f: EditableFeature): "L" | "P" {
  return isLineFeature(f) ? "L" : "P";
}

export function createLineFeature(coords: [number, number][]): EditableFeature {
  return {
    type: "Feature",
    id: nextId("line"),
    geometry: { type: "LineString", coordinates: coords },
    properties: {
      name: "Ny linje",
      segmentNumber: "",
      ownerGroup: "",
      responsibleProperty: "",
      category: "other",
      status: "proposed",
      fenceType: "",
      installationType: "ground-mounted",
      heightCm: 100,
      foundationType: "to-be-decided",
      lighting: false,
      lengthOverrideMetres: null,
      description: "",
      supplierComment: "",
      dovreComment: "",
      includeInQuote: true,
    },
  };
}

export function createPointFeature(coord: [number, number]): EditableFeature {
  return {
    type: "Feature",
    id: nextId("point"),
    geometry: { type: "Point", coordinates: coord },
    properties: {
      title: "Nytt notat",
      text: "",
      category: "clarification-needed",
      importance: "medium",
    },
  };
}

export function buildMapGeoJson(
  features: EditableFeature[],
  selectedId: string | null,
): GeoJSON.FeatureCollection {
  return {
    type: "FeatureCollection",
    features: features.map((f) => {
      const selected = f.id === selectedId ? 1 : 0;
      if (isLineFeature(f)) {
        const owner = f.properties.responsibleProperty;
        const status = f.properties.status;
        const inQuote = f.properties.includeInQuote;
        return {
          type: "Feature",
          id: f.id,
          geometry: f.geometry,
          properties: {
            ...f.properties,
            _geomType: "line",
            _color: colorForOwner(typeof owner === "string" ? owner : ""),
            _dashed: status === "existing" ? 1 : status === "optional" ? 2 : 0,
            _muted: inQuote === false ? 1 : 0,
            _selected: selected,
          },
        };
      }
      return {
        type: "Feature",
        id: f.id,
        geometry: f.geometry,
        properties: {
          ...f.properties,
          _geomType: "point",
          _selected: selected,
        },
      };
    }),
  };
}

export function buildLabelGeoJson(features: EditableFeature[]): GeoJSON.FeatureCollection {
  return {
    type: "FeatureCollection",
    features: features.filter(isLineFeature).map((f) => {
      const off = f.properties.lengthOverrideMetres;
      const len =
        typeof off === "number" ? off : calculatedLengthMetres(f.geometry.coordinates);
      const seg = f.properties.segmentNumber;
      const mid = midpoint(f.geometry.coordinates);
      return {
        type: "Feature",
        id: `${f.id}-label`,
        geometry: { type: "Point", coordinates: mid },
        properties: {
          label: `${typeof seg === "string" ? seg : "?"} · ${formatMetres(len)}`,
        },
      };
    }),
  };
}

function midpoint(coords: [number, number][]): [number, number] {
  const i = Math.floor(coords.length / 2);
  return coords[i] ?? coords[0];
}

export function buildEditVerticesGeoJson(feature: EditableFeature | null): GeoJSON.FeatureCollection {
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
