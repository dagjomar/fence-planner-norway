import type { StyleSpecification } from "maplibre-gl";

/**
 * Keyless basemaps that work under GitHub Pages without secrets.
 *
 * Kartverket WMTS (Web Mercator) — note {z}/{y}/{x} order, not OSM's {z}/{x}/{y}.
 * Docs: https://cache.kartverket.no/
 */
export type BasemapId = "standard" | "aerial" | "print";

const KARTVERKET_ATTR = "© Kartverket";

function kartverketStyle(layer: "topo" | "topograatone"): StyleSpecification {
  return {
    version: 8,
    sources: {
      kartverket: {
        type: "raster",
        tiles: [
          `https://cache.kartverket.no/v1/wmts/1.0.0/${layer}/default/webmercator/{z}/{y}/{x}.png`,
        ],
        tileSize: 256,
        attribution: KARTVERKET_ATTR,
        // Kartverket webmercator matrices stop at z18; MapLibre overzooms beyond that.
        maxzoom: 18,
      },
    },
    layers: [{ id: "kartverket", type: "raster", source: "kartverket" }],
  };
}

export const BASEMAPS: Record<BasemapId, { label: string; style: StyleSpecification }> = {
  standard: {
    label: "Norgeskart",
    style: kartverketStyle("topo"),
  },
  aerial: {
    label: "Flyfoto",
    style: {
      version: 8,
      sources: {
        esri: {
          type: "raster",
          tiles: [
            "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
          ],
          tileSize: 256,
          attribution: "Tiles © Esri — Source: Esri, Maxar, Earthstar Geographics",
          maxzoom: 22,
        },
      },
      layers: [{ id: "esri", type: "raster", source: "esri" }],
    },
  },
  print: {
    label: "Gråtone",
    style: kartverketStyle("topograatone"),
  },
};

/**
 * Colour palette per responsible property.
 * Cool tones only — warm amber/orange clashes with the red fence stroke.
 */
export const OWNER_COLORS: Record<string, string> = {
  GL16: "#0f766e", // teal
  GL18: "#1d4ed8", // blue
  GL20: "#6d28d9", // violet
  Delt: "#334155", // slate
};

export function colorForOwner(responsibleProperty: string): string {
  return OWNER_COLORS[responsibleProperty] ?? "#475569";
}
