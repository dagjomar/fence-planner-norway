export type FenceStatus = "existing" | "proposed" | "optional";
export type FenceCategory = "property-boundary" | "road-side" | "other";
export type OwnerCode = "GL16" | "GL18" | "GL20" | "Delt";

export interface FenceProperties {
  name: string;
  segmentNumber: string;
  ownerGroup: string;
  responsibleProperty: OwnerCode | string;
  category: FenceCategory;
  status: FenceStatus;
  fenceType: string;
  installationType: string;
  heightCm: number;
  foundationType: string;
  lighting: boolean;
  lengthOverrideMetres: number | null;
  description: string;
  supplierComment: string;
  dovreComment: string;
  includeInQuote: boolean;
}

export interface FenceFeature {
  type: "Feature";
  id: string;
  geometry: { type: "LineString"; coordinates: [number, number][] };
  properties: FenceProperties;
}

export interface FenceCollection {
  type: "FeatureCollection";
  features: FenceFeature[];
}

export interface AnnotationProperties {
  title: string;
  text: string;
}

export interface AnnotationFeature {
  type: "Feature";
  id: string;
  geometry: { type: "Point"; coordinates: [number, number] };
  properties: AnnotationProperties;
}

/** Matrikkel teig for one project property (Norgeskart API path). */
export interface ProjectProperty {
  code: OwnerCode | string;
  address: string;
  /** Path segment for https://api.norgeskart.no/v1/teiger/{teigPath}/ */
  teigPath: string;
}

export interface ProjectConfig {
  title: string;
  status: string;
  lastUpdated: string;
  location: string;
  map: {
    center: [number, number];
    zoom: number;
    minZoom: number;
    maxZoom: number;
    pitch?: number;
    bearing?: number;
  };
  properties?: ProjectProperty[];
  disclaimer: string;
}

export interface PropertyBoundaryProperties {
  code: string;
  address: string;
  teigId: string;
  matrikkelNr: string;
  arealM2: number | null;
  kommunenr: string;
  gardsnr: string;
  bruksnr: string;
}

export interface PropertyBoundaryFeature {
  type: "Feature";
  id: string;
  geometry: { type: "Polygon"; coordinates: [number, number][][] };
  properties: PropertyBoundaryProperties;
}

export interface PropertyBoundaryCollection {
  type: "FeatureCollection";
  features: PropertyBoundaryFeature[];
}

export interface ProductInfo {
  name: string;
  supplier: string;
  productUrl: string;
  imageUrl: string;
  material: string;
  color: string;
  nominalHeightCm: number;
  panelWidthCm: number;
  postSpacingCm: number;
  mountingMethod: string;
  postLightsAvailable: boolean;
  priceNotes: string;
  priceObtainedDate: string | null;
  generalComments: string;
}

/** Unified editable GeoJSON feature (fence line or annotation point). */
export interface EditableFeature {
  type: "Feature";
  id: string;
  geometry:
    | { type: "LineString"; coordinates: [number, number][] }
    | { type: "Point"; coordinates: [number, number] };
  properties: Record<string, unknown>;
}

export interface EditableCollection {
  type: "FeatureCollection";
  features: EditableFeature[];
}