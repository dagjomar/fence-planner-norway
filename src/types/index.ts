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
  category:
    | "terrain"
    | "gate"
    | "connection"
    | "foundation"
    | "existing-structure"
    | "clarification-needed"
    | "supplier"
    | "dovre-municipality";
  importance: "low" | "medium" | "high";
}

export interface AnnotationFeature {
  type: "Feature";
  id: string;
  geometry: { type: "Point"; coordinates: [number, number] };
  properties: AnnotationProperties;
}

export interface AnnotationCollection {
  type: "FeatureCollection";
  features: AnnotationFeature[];
}

export interface ProjectConfig {
  title: string;
  status: string;
  lastUpdated: string;
  location: string;
  map: { center: [number, number]; zoom: number; minZoom: number; maxZoom: number };
  disclaimer: string;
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

export interface TempFeature {
  type: "Feature";
  id: string;
  geometry:
    | { type: "LineString"; coordinates: [number, number][] }
    | { type: "Point"; coordinates: [number, number] };
  properties: {
    kind: "line" | "point";
    name?: string;
    scenario?: string;
    relatedProperty?: string;
    fenceType?: string;
    heightCm?: number;
    lighting?: boolean;
    note?: string;
    createdAt: string;
  };
}
