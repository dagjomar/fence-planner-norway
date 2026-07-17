import type {
  ProjectProperty,
  PropertyBoundaryCollection,
  PropertyBoundaryFeature,
} from "@/types";

const TEIG_API = "https://api.norgeskart.no/v1/teiger";

function elementsByLocalName(root: ParentNode, localName: string): Element[] {
  return Array.from(root.querySelectorAll("*")).filter(
    (el) => el.localName === localName,
  ) as Element[];
}

function firstByLocalName(root: ParentNode, localName: string): Element | null {
  return elementsByLocalName(root, localName)[0] ?? null;
}

function textByLocalName(root: ParentNode, localName: string): string {
  return firstByLocalName(root, localName)?.textContent?.trim() ?? "";
}

/** GML posList in this API is lat/lon pairs (EPSG:4326 axis order). GeoJSON needs lon/lat. */
function parsePosList(posList: string): [number, number][] {
  const nums = posList.trim().split(/\s+/).map(Number);
  const ring: [number, number][] = [];
  for (let i = 0; i + 1 < nums.length; i += 2) {
    const lat = nums[i];
    const lon = nums[i + 1];
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    ring.push([lon, lat]);
  }
  return ring;
}

function closeRing(ring: [number, number][]): [number, number][] {
  if (ring.length < 3) return ring;
  const [fx, fy] = ring[0];
  const [lx, ly] = ring[ring.length - 1];
  if (fx !== lx || fy !== ly) return [...ring, [fx, fy]];
  return ring;
}

export function parseTeigXml(
  xml: string,
  meta: { code: string; address: string; teigPath: string },
): PropertyBoundaryFeature[] {
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  if (doc.querySelector("parsererror")) {
    throw new Error(`Ugyldig XML fra Matrikkel for ${meta.teigPath}`);
  }

  const teiger = elementsByLocalName(doc, "TEIGWFS");
  const features: PropertyBoundaryFeature[] = [];

  teiger.forEach((teig, index) => {
    const flate = firstByLocalName(teig, "FLATE");
    if (!flate) return;
    const posList = textByLocalName(flate, "posList");
    if (!posList) return;

    const ring = closeRing(parsePosList(posList));
    if (ring.length < 4) return;

    const teigId = textByLocalName(teig, "TEIGID") || `${meta.teigPath}-${index}`;
    const arealRaw = textByLocalName(teig, "AREAL");
    const arealM2 = arealRaw ? Number(arealRaw) : null;

    features.push({
      type: "Feature",
      id: `${meta.code}-${teigId}`,
      geometry: { type: "Polygon", coordinates: [ring] },
      properties: {
        code: meta.code,
        address: meta.address,
        teigId,
        matrikkelNr: textByLocalName(teig, "MATRIKKELNR") || meta.teigPath,
        arealM2: Number.isFinite(arealM2) ? arealM2 : null,
        kommunenr: textByLocalName(teig, "KOMMUNENR"),
        gardsnr: textByLocalName(teig, "GARDSNR"),
        bruksnr: textByLocalName(teig, "BRUKSNR"),
      },
    });
  });

  return features;
}

export async function fetchTeig(
  property: ProjectProperty,
  signal?: AbortSignal,
): Promise<PropertyBoundaryFeature[]> {
  const url = `${TEIG_API}/${property.teigPath}/`;
  const res = await fetch(url, { signal, headers: { Accept: "application/xml, text/xml, */*" } });
  if (!res.ok) throw new Error(`Matrikkel ${property.teigPath}: ${res.status} ${res.statusText}`);
  const xml = await res.text();
  return parseTeigXml(xml, {
    code: property.code,
    address: property.address,
    teigPath: property.teigPath,
  });
}

export async function fetchPropertyBoundaries(
  properties: ProjectProperty[],
  signal?: AbortSignal,
): Promise<PropertyBoundaryCollection> {
  const batches = await Promise.all(properties.map((p) => fetchTeig(p, signal)));
  return {
    type: "FeatureCollection",
    features: batches.flat(),
  };
}

export const EMPTY_PROPERTY_BOUNDARIES: PropertyBoundaryCollection = {
  type: "FeatureCollection",
  features: [],
};
