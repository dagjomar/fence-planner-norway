import { ClientOnly, createFileRoute } from "@tanstack/react-router";
import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useStaticJson } from "@/hooks/useStaticJson";
import { useEditableFeatures } from "@/hooks/useEditableFeatures";
import { usePropertyBoundaries } from "@/hooks/usePropertyBoundaries";
import type { EditableCollection, EditableFeature, ProjectConfig } from "@/types";
import type { BasemapId } from "@/lib/mapConfig";
import {
  BasemapSwitcher,
  FenceExtrusionToggle,
  MapViewInfo,
  PropertyBoundariesToggle,
  type MapViewState,
} from "@/components/map/MapControls";
import { FeatureListPanel } from "@/components/editing/FeatureListPanel";
import { FeatureEditorPanel } from "@/components/editing/FeatureEditorPanel";
import { createLineFeature, createPointFeature } from "@/lib/featureHelpers";
import { downloadGeoJson, featuresToExport, todayIsoDate, validateGeoJsonImport } from "@/lib/geojson";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const ProjectMap = lazy(() => import("@/components/map/ProjectMap"));

function geoJsonText(features: EditableFeature[]) {
  return JSON.stringify(featuresToExport(features), null, 2);
}

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Gjerdeplan – Gammel-lina 16, 18 og 20" },
      { name: "description", content: "Planleggingsverktøy for erstatningsgjerde mellom og rundt eiendommene Gammel-lina 16, 18 og 20 i Trondheim." },
      { property: "og:title", content: "Gjerdeplan – Gammel-lina 16, 18 og 20" },
      { property: "og:description", content: "Kart, lengder og skisseverktøy for gjerdeprosjektet." },
    ],
  }),
  component: Home,
});

function Home() {
  const project = useStaticJson<ProjectConfig>(withBase("/data/project.json"));
  const features = useStaticJson<EditableCollection>(withBase("/data/fence-segments.geojson"));

  const editable = useEditableFeatures(features.data);

  const [basemap, setBasemap] = useState<BasemapId>("print");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [panelOpen, setPanelOpen] = useState(true);
  const [drawTool, setDrawTool] = useState<"line" | "point" | null>(null);
  const [snap, setSnap] = useState(true);
  const [showPropertyBoundaries, setShowPropertyBoundaries] = useState(false);
  const [extrudeFences, setExtrudeFences] = useState(true);
  const [mapView, setMapView] = useState<MapViewState | null>(null);

  const propertyBoundaries = usePropertyBoundaries(
    showPropertyBoundaries,
    project.data?.properties,
  );

  useEffect(() => {
    const params = new URLSearchParams(window.location.hash.slice(1));
    const b = params.get("b") as BasemapId | null;
    const s = params.get("s");
    if (b && ["standard", "aerial", "print"].includes(b)) setBasemap(b);
    if (s) setSelectedId(s);
    if (params.get("eiendom") === "1") setShowPropertyBoundaries(true);
    if (params.get("3d") === "0") setExtrudeFences(false);
  }, []);

  const onViewChange = useCallback((view: MapViewState) => {
    setMapView(view);
  }, []);

  useEffect(() => {
    const params = new URLSearchParams();
    params.set("b", basemap);
    if (selectedId) params.set("s", selectedId);
    if (showPropertyBoundaries) params.set("eiendom", "1");
    if (!extrudeFences) params.set("3d", "0");
    history.replaceState(null, "", `#${params.toString()}`);
  }, [basemap, selectedId, showPropertyBoundaries, extrudeFences]);

  const loading = !project.data || !features.data || !editable.initialized;
  const anyError = project.error || features.error;

  const drawing = useMemo(
    () => ({
      tool: drawTool,
      snap,
      onFinishLine: (coords: [number, number][]) => {
        const f = createLineFeature(coords);
        editable.add(f);
        setSelectedId(f.id);
        setDrawTool(null);
      },
      onAddPoint: (c: [number, number]) => {
        const f = createPointFeature(c);
        editable.add(f);
        setSelectedId(f.id);
        setDrawTool(null);
      },
    }),
    [drawTool, snap, editable],
  );

  const selectedFeature = selectedId
    ? editable.features.find((f) => f.id === selectedId)
    : undefined;

  function exportState() {
    downloadGeoJson(`gjerdeplan-${todayIsoDate()}.geojson`, featuresToExport(editable.features));
  }

  function resetView() {
    setBasemap("print");
    setSelectedId(null);
    setDrawTool(null);
  }

  if (anyError) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6 text-center">
        <div>
          <h1 className="text-lg font-semibold">Kunne ikke laste prosjektdata</h1>
          <p className="mt-2 text-sm text-slate-600">
            {String(project.error ?? features.error)}
          </p>
        </div>
      </div>
    );
  }

  if (loading || !project.data || !features.data) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-sm text-slate-500">Laster prosjektdata …</div>
      </div>
    );
  }

  return (
    <div className="flex h-screen flex-col bg-slate-50 text-slate-900">
      <Header
        project={project.data}
        features={editable.features}
        onPrint={() => window.print()}
        onExport={exportState}
        onImport={(fs) => {
          editable.replaceAll(fs);
          setSelectedId(null);
        }}
        onResetToStatic={() => {
          editable.resetToStatic();
          setSelectedId(null);
        }}
        onReset={resetView}
        onTogglePanel={() => setPanelOpen((v) => !v)}
        panelOpen={panelOpen}
      />

      <div className="flex min-h-0 flex-1">
        <main className="relative min-h-0 min-w-0 flex-1">
          <ClientOnly fallback={<div className="flex h-full items-center justify-center text-slate-500">Laster kart …</div>}>
            <Suspense fallback={<div className="flex h-full items-center justify-center text-slate-500">Laster kart …</div>}>
              <ProjectMap
                project={project.data}
                features={editable.features}
                basemap={basemap}
                selectedId={selectedId}
                onSelect={setSelectedId}
                onViewChange={onViewChange}
                onUpdateGeometry={editable.updateGeometry}
                showPropertyBoundaries={showPropertyBoundaries}
                propertyBoundaries={propertyBoundaries.data}
                extrudeFences={extrudeFences}
                drawing={drawing}
              />
            </Suspense>
          </ClientOnly>

          <div className="no-print pointer-events-none absolute left-3 top-3 z-10 flex flex-col gap-2">
            <div className="pointer-events-auto">
              <BasemapSwitcher value={basemap} onChange={setBasemap} />
            </div>
            <div className="pointer-events-auto">
              <PropertyBoundariesToggle
                checked={showPropertyBoundaries}
                onChange={setShowPropertyBoundaries}
                loading={propertyBoundaries.loading}
                error={propertyBoundaries.error}
              />
            </div>
            <div className="pointer-events-auto">
              <FenceExtrusionToggle checked={extrudeFences} onChange={setExtrudeFences} />
            </div>
            <div className="pointer-events-auto">
              <MapViewInfo view={mapView} />
            </div>
            <div className="pointer-events-auto w-56">
              <FeatureListPanel
                features={editable.features}
                selectedId={selectedId}
                onSelect={setSelectedId}
                onRemove={(id) => {
                  editable.remove(id);
                  if (selectedId === id) setSelectedId(null);
                }}
              />
            </div>
          </div>
        </main>

        {panelOpen && (
          <aside className="no-print flex w-[380px] shrink-0 flex-col gap-3 overflow-y-auto border-l border-slate-200 bg-slate-50 p-4 lg:w-[420px]">
            <FeatureEditorPanel
              tool={drawTool}
              snap={snap}
              canUndo={editable.canUndo}
              canRedo={editable.canRedo}
              selectedFeature={selectedFeature}
              onTool={setDrawTool}
              onSnap={setSnap}
              onUndo={editable.undo}
              onRedo={editable.redo}
              onUpdate={editable.updateProperties}
              onDeselect={() => setSelectedId(null)}
            />
            {project.data.disclaimer ? (
              <p className="rounded-md bg-amber-50 p-2 text-xs text-amber-900">
                {project.data.disclaimer}
              </p>
            ) : null}
          </aside>
        )}
      </div>
    </div>
  );
}

function Header({
  project,
  features,
  onPrint,
  onExport,
  onImport,
  onResetToStatic,
  onReset,
  onTogglePanel,
  panelOpen,
}: {
  project: ProjectConfig;
  features: EditableFeature[];
  onPrint: () => void;
  onExport: () => void;
  onImport: (features: EditableFeature[]) => void;
  onResetToStatic: () => void;
  onReset: () => void;
  onTogglePanel: () => void;
  panelOpen: boolean;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [importErr, setImportErr] = useState<string | null>(null);
  const [pendingImport, setPendingImport] = useState<EditableFeature[] | null>(null);
  const [showGeoJson, setShowGeoJson] = useState(false);
  const [copied, setCopied] = useState(false);
  const featureCount = features.length;

  async function copyGeoJson() {
    try {
      await navigator.clipboard.writeText(geoJsonText(features));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  }

  function handleImportFile(file: File) {
    file.text().then((text) => {
      const res = validateGeoJsonImport(text);
      if (!res.ok) {
        setImportErr(res.error ?? "Ugyldig fil");
        setPendingImport(null);
        return;
      }
      setImportErr(null);
      setPendingImport(res.features);
    });
  }

  function confirmImport() {
    if (pendingImport) onImport(pendingImport);
    setPendingImport(null);
  }

  return (
    <header className="no-print border-b border-slate-200 bg-white px-4 py-3">
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="truncate text-base font-semibold text-slate-900 sm:text-lg">{project.title}</h1>
          <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-500">
            <span className="inline-flex items-center rounded-full bg-amber-100 px-2 py-0.5 text-amber-800">
              {project.status}
            </span>
            <span>Oppdatert {project.lastUpdated}</span>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-1.5">
          <HeaderBtn onClick={onPrint}>Skriv ut</HeaderBtn>
          <HeaderBtn onClick={() => setShowGeoJson(true)} disabled={featureCount === 0}>
            Vis GeoJSON
          </HeaderBtn>
          <HeaderBtn onClick={copyGeoJson} disabled={featureCount === 0}>
            {copied ? "Kopiert!" : "Kopier GeoJSON"}
          </HeaderBtn>
          <HeaderBtn onClick={onExport} disabled={featureCount === 0}>
            Eksporter GeoJSON
          </HeaderBtn>
          <HeaderBtn onClick={() => fileRef.current?.click()}>Importer GeoJSON</HeaderBtn>
          <HeaderBtn onClick={onResetToStatic}>Tilbakestill til original</HeaderBtn>
          <HeaderBtn onClick={onReset}>Nullstill visning</HeaderBtn>
          <HeaderBtn onClick={onTogglePanel} ariaLabel="Vis eller skjul panel">
            {panelOpen ? "Skjul panel" : "Vis panel"}
          </HeaderBtn>
          <input
            ref={fileRef}
            type="file"
            accept=".geojson,application/geo+json,application/json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleImportFile(f);
              e.target.value = "";
            }}
          />
        </div>
      </div>
      {importErr && (
        <p className="mt-2 text-xs text-rose-600">Import feilet: {importErr}</p>
      )}
      {pendingImport && (
        <div className="mt-2 flex flex-wrap items-center gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm">
          <p className="text-amber-900">
            Erstatte alle {featureCount} objekter med {pendingImport.length} importerte?
          </p>
          <button
            onClick={confirmImport}
            className="rounded-md bg-amber-700 px-3 py-1 text-xs font-medium text-white hover:bg-amber-800"
          >
            Erstatt alt
          </button>
          <button
            onClick={() => setPendingImport(null)}
            className="rounded-md border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Avbryt
          </button>
        </div>
      )}

      <Dialog open={showGeoJson} onOpenChange={setShowGeoJson}>
        <DialogContent className="max-h-[85vh] max-w-3xl gap-3 overflow-hidden sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>GeoJSON</DialogTitle>
            <DialogDescription>
              {featureCount} objekt{featureCount === 1 ? "" : "er"} i FeatureCollection
            </DialogDescription>
          </DialogHeader>
          <pre className="max-h-[min(60vh,32rem)] overflow-auto rounded-md border border-slate-200 bg-slate-50 p-3 text-xs leading-relaxed text-slate-800">
            {geoJsonText(features)}
          </pre>
          <DialogFooter>
            <HeaderBtn onClick={copyGeoJson}>{copied ? "Kopiert!" : "Kopier GeoJSON"}</HeaderBtn>
            <HeaderBtn onClick={() => setShowGeoJson(false)}>Lukk</HeaderBtn>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </header>
  );
}

function HeaderBtn({
  children,
  onClick,
  ariaLabel,
  disabled,
}: {
  children: React.ReactNode;
  onClick: () => void;
  ariaLabel?: string;
  disabled?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      aria-label={ariaLabel}
      disabled={disabled}
      className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
    >
      {children}
    </button>
  );
}

function withBase(path: string) {
  const base = (import.meta.env.BASE_URL || "/").replace(/\/$/, "");
  return `${base}${path}`;
}
