import type { StyleSpecification } from "maplibre-gl";

/** Keyless basemaps that work under GitHub Pages without secrets. */
export type BasemapId = "standard" | "aerial" | "print";

export const BASEMAPS: Record<BasemapId, { label: string; style: StyleSpecification }> = {
  standard: {
    label: "Standardkart",
    style: {
      version: 8,
      sources: {
        osm: {
          type: "raster",
          tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
          tileSize: 256,
          attribution: "© OpenStreetMap-bidragsytere",
          maxzoom: 19,
        },
      },
      layers: [{ id: "osm", type: "raster", source: "osm" }],
    },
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
    label: "Lyskart (utskrift)",
    style: {
      version: 8,
      sources: {
        carto: {
          type: "raster",
          tiles: [
            "https://a.basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png",
            "https://b.basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png",
            "https://c.basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png",
          ],
          tileSize: 256,
          attribution: "© OpenStreetMap-bidragsytere, © CARTO",
          maxzoom: 20,
        },
      },
      layers: [{ id: "carto", type: "raster", source: "carto" }],
    },
  },
};

/** Colour palette per responsible property. */
export const OWNER_COLORS: Record<string, string> = {
  GL16: "#0f766e", // teal
  GL18: "#b45309", // amber
  GL20: "#6d28d9", // violet
  Delt: "#334155", // slate
};

export function colorForOwner(responsibleProperty: string): string {
  return OWNER_COLORS[responsibleProperty] ?? "#475569";
}
