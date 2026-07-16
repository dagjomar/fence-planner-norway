import { ClientOnly, createFileRoute } from "@tanstack/react-router";
import { Suspense, lazy, useCallback, useEffect, useMemo, useState } from "react";
import { useStaticJson } from "@/hooks/useStaticJson";
import { useEditableFeatures } from "@/hooks/useEditableFeatures";
import type {
  AnnotationCollection,
  FenceCollection,
  ProductInfo,
  ProjectConfig,
} from "@/types";
import type { BasemapId } from "@/lib/mapConfig";
import { BasemapSwitcher } from "@/components/map/MapControls";
import { FeatureListPanel } from "@/components/editing/FeatureListPanel";
import { FeatureEditorPanel } from "@/components/editing/FeatureEditorPanel";
import { ProductCard } from "@/components/project/ProductCard";
import { createLineFeature, createPointFeature } from "@/lib/featureHelpers";
import { downloadGeoJson, featuresToExport, todayIsoDate } from "@/lib/geojson";

const ProjectMap = lazy(() => import("@/components/map/ProjectMap"));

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
  const fences = useStaticJson<FenceCollection>(withBase("/data/fence-segments.geojson"));
  const annotations = useStaticJson<AnnotationCollection>(withBase("/data/annotations.geojson"));
  const product = useStaticJson<ProductInfo>(withBase("/data/products.json"));

  const editable = useEditableFeatures(fences.data, annotations.data);

  const [basemap, setBasemap] = useState<BasemapId>("standard");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [panelOpen, setPanelOpen] = useState(true);
  const [drawTool, setDrawTool] = useState<"line" | "point" | null>(null);
  const [snap, setSnap] = useState(true);

  useEffect(() => {
    const params = new URLSearchParams(window.location.hash.slice(1));
    const b = params.get("b") as BasemapId | null;
    const s = params.get("s");
    if (b && ["standard", "aerial", "print"].includes(b)) setBasemap(b);
    if (s) setSelectedId(s);
  }, []);

  const onViewChange = useCallback(() => {}, []);

  useEffect(() => {
    const params = new URLSearchParams();
    params.set("b", basemap);
    if (selectedId) params.set("s", selectedId);
    history.replaceState(null, "", `#${params.toString()}`);
  }, [basemap, selectedId]);

  const loading = !project.data || !fences.data || !annotations.data || !product.data || !editable.initialized;
  const anyError = project.error || fences.error || annotations.error || product.error;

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
    setBasemap("standard");
    setSelectedId(null);
    setDrawTool(null);
  }

  if (anyError) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6 text-center">
        <div>
          <h1 className="text-lg font-semibold">Kunne ikke laste prosjektdata</h1>
          <p className="mt-2 text-sm text-slate-600">
            {String(project.error ?? fences.error ?? annotations.error ?? product.error)}
          </p>
        </div>
      </div>
    );
  }

  if (loading || !project.data || !fences.data || !annotations.data || !product.data) {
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
        onPrint={() => window.print()}
        onExport={exportState}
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
                drawing={drawing}
              />
            </Suspense>
          </ClientOnly>

          <div className="no-print pointer-events-none absolute left-3 top-3 z-10 flex flex-col gap-2">
            <div className="pointer-events-auto">
              <BasemapSwitcher value={basemap} onChange={setBasemap} />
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
              features={editable.features}
              onTool={setDrawTool}
              onSnap={setSnap}
              onUndo={editable.undo}
              onRedo={editable.redo}
              onUpdate={editable.updateProperties}
              onDeselect={() => setSelectedId(null)}
              onExport={exportState}
              onImport={(fs) => {
                editable.replaceAll(fs);
                setSelectedId(null);
              }}
              onResetToStatic={() => {
                editable.resetToStatic();
                setSelectedId(null);
              }}
            />
            <ProductCard product={product.data} />
            <p className="rounded-md bg-amber-50 p-2 text-xs text-amber-900">
              {project.data.disclaimer}
            </p>
          </aside>
        )}
      </div>
    </div>
  );
}

function Header({
  project,
  onPrint,
  onExport,
  onReset,
  onTogglePanel,
  panelOpen,
}: {
  project: ProjectConfig;
  onPrint: () => void;
  onExport: () => void;
  onReset: () => void;
  onTogglePanel: () => void;
  panelOpen: boolean;
}) {
  return (
    <header className="no-print flex items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 py-3">
      <div className="min-w-0">
        <h1 className="truncate text-base font-semibold text-slate-900 sm:text-lg">{project.title}</h1>
        <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-500">
          <span className="inline-flex items-center rounded-full bg-amber-100 px-2 py-0.5 text-amber-800">
            {project.status}
          </span>
          <span>Oppdatert {project.lastUpdated}</span>
        </div>
      </div>
      <div className="flex items-center gap-1.5">
        <HeaderBtn onClick={onPrint}>Skriv ut</HeaderBtn>
        <HeaderBtn onClick={onExport}>Eksporter</HeaderBtn>
        <HeaderBtn onClick={onReset}>Nullstill visning</HeaderBtn>
        <HeaderBtn onClick={onTogglePanel} ariaLabel="Vis eller skjul panel">
          {panelOpen ? "Skjul panel" : "Vis panel"}
        </HeaderBtn>
      </div>
    </header>
  );
}

function HeaderBtn({ children, onClick, ariaLabel }: { children: React.ReactNode; onClick: () => void; ariaLabel?: string }) {
  return (
    <button
      onClick={onClick}
      aria-label={ariaLabel}
      className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
    >
      {children}
    </button>
  );
}

function withBase(path: string) {
  const base = (import.meta.env.BASE_URL || "/").replace(/\/$/, "");
  return `${base}${path}`;
}
