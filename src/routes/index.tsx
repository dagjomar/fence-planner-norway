import { ClientOnly, createFileRoute } from "@tanstack/react-router";
import { Suspense, lazy, useCallback, useEffect, useMemo, useState } from "react";
import { useStaticJson } from "@/hooks/useStaticJson";
import { useTempLayer } from "@/hooks/useTempLayer";
import type {
  AnnotationCollection,
  FenceCollection,
  FenceFeature,
  ProductInfo,
  ProjectConfig,
  TempFeature,
} from "@/types";
import type { BasemapId } from "@/lib/mapConfig";
import { BasemapSwitcher, LayerControls, Legend } from "@/components/map/MapControls";
import { ProductCard } from "@/components/project/ProductCard";
import { ProjectSummary, SegmentTable } from "@/components/project/ProjectPanels";
import { DrawingToolbar } from "@/components/drawing/DrawingToolbar";
import { downloadGeoJson, fenceToTempFeature, fencesToTempFeatures, todayIsoDate, toFeatureCollection } from "@/lib/geojson";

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

const DEFAULT_LAYERS = { fences: true, annotations: true, temp: true };

function Home() {
  const project = useStaticJson<ProjectConfig>(withBase("/data/project.json"));
  const fences = useStaticJson<FenceCollection>(withBase("/data/fence-segments.geojson"));
  const annotations = useStaticJson<AnnotationCollection>(withBase("/data/annotations.geojson"));
  const product = useStaticJson<ProductInfo>(withBase("/data/products.json"));

  const [basemap, setBasemap] = useState<BasemapId>("standard");
  const [visibleLayers, setVisibleLayers] = useState<Record<string, boolean>>(DEFAULT_LAYERS);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [panelOpen, setPanelOpen] = useState(true);
  const [drawActive, setDrawActive] = useState(false);
  const [drawTool, setDrawTool] = useState<"line" | "point" | null>(null);
  const [snap, setSnap] = useState(true);
  const [selectedTempId, setSelectedTempId] = useState<string | null>(null);
  const temp = useTempLayer();

  // URL state (hash-based to avoid TanStack router config)
  useEffect(() => {
    const params = new URLSearchParams(window.location.hash.slice(1));
    const b = params.get("b") as BasemapId | null;
    const s = params.get("s");
    if (b && ["standard", "aerial", "print"].includes(b)) setBasemap(b);
    if (s) setSelectedId(s);
    const l = params.get("l");
    if (l) {
      const keys = l.split(",");
      setVisibleLayers({
        fences: keys.includes("f"),
        annotations: keys.includes("a"),
        temp: keys.includes("t"),
      });
    }
  }, []);

  const onViewChange = useCallback(() => {
    // Center/zoom sync omitted from URL to keep it short; extendable.
  }, []);
  useEffect(() => {
    const l = [
      visibleLayers.fences && "f",
      visibleLayers.annotations && "a",
      visibleLayers.temp && "t",
    ].filter(Boolean).join(",");
    const params = new URLSearchParams();
    params.set("b", basemap);
    if (selectedId) params.set("s", selectedId);
    params.set("l", l);
    history.replaceState(null, "", `#${params.toString()}`);
  }, [basemap, selectedId, visibleLayers]);

  const loading = !project.data || !fences.data || !annotations.data || !product.data;
  const anyError = project.error || fences.error || annotations.error || product.error;

  const drawing = useMemo(
    () => ({
      active: drawActive,
      tool: drawActive ? drawTool : null,
      snap,
      onFinishLine: (coords: [number, number][]) => {
        const f: TempFeature = {
          type: "Feature",
          id: `temp-${Date.now()}`,
          geometry: { type: "LineString", coordinates: coords },
          properties: { kind: "line", name: "Skisse", createdAt: new Date().toISOString() },
        };
        temp.add(f);
      },
      onAddPoint: (c: [number, number]) => {
        const id = `temp-${Date.now()}`;
        const f: TempFeature = {
          type: "Feature",
          id,
          geometry: { type: "Point", coordinates: c },
          properties: { kind: "point", name: "Punktnotat", createdAt: new Date().toISOString() },
        };
        temp.add(f);
        setSelectedTempId(id);
        setDrawTool(null);
      },
    }),
    [drawActive, drawTool, snap, temp],
  );

  function activateSketch() {
    setDrawActive(true);
    setDrawTool("line");
    setVisibleLayers((prev) => ({ ...prev, temp: true }));
  }

  function copyFenceToSketch(fence: FenceFeature) {
    activateSketch();
    temp.add(fenceToTempFeature(fence));
    setSelectedTempId(null);
    setSelectedId(null);
  }

  function copyAllFencesToSketch() {
    if (!fences.data) return;
    activateSketch();
    temp.importMany(fencesToTempFeatures(fences.data));
    setSelectedTempId(null);
    setSelectedId(null);
  }

  function exportComplete() {
    if (!fences.data) return;
    downloadGeoJson(`gjerdeplan-komplett-${todayIsoDate()}.geojson`, {
      type: "FeatureCollection",
      features: [
        ...fences.data.features,
        ...(annotations.data?.features ?? []),
        ...temp.features,
      ],
    });
  }

  function resetView() {
    setBasemap("standard");
    setVisibleLayers(DEFAULT_LAYERS);
    setSelectedId(null);
    setDrawActive(false);
    setDrawTool(null);
    setSelectedTempId(null);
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
        onExport={exportComplete}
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
                fences={fences.data}
                annotations={annotations.data}
                basemap={basemap}
                visibleLayers={visibleLayers}
                selectedId={selectedId}
                onSelect={setSelectedId}
                onViewChange={onViewChange}
                tempFeatures={temp.features}
                selectedTempId={selectedTempId}
                onSelectTemp={setSelectedTempId}
                onUpdateTempGeometry={temp.updateGeometry}
                onCopyToSketch={copyFenceToSketch}
                drawing={drawing}
              />
            </Suspense>
          </ClientOnly>

          <div className="no-print pointer-events-none absolute left-3 top-3 z-10 flex flex-col gap-2">
            <div className="pointer-events-auto">
              <BasemapSwitcher value={basemap} onChange={setBasemap} />
            </div>
            <div className="pointer-events-auto w-56">
              <LayerControls
                layers={visibleLayers}
                onChange={(id, v) => setVisibleLayers((prev) => ({ ...prev, [id]: v }))}
              />
            </div>
            <div className="pointer-events-auto w-56">
              <Legend />
            </div>
          </div>
        </main>

        {panelOpen && (
          <aside className="no-print flex w-[380px] shrink-0 flex-col gap-3 overflow-y-auto border-l border-slate-200 bg-slate-50 p-4 lg:w-[420px]">
            <ProjectSummary fences={fences.data} />
            <SegmentTable fences={fences.data} onSelect={setSelectedId} selectedId={selectedId} />
            <DrawingToolbar
              active={drawActive}
              tool={drawTool}
              snap={snap}
              canUndo={temp.canUndo}
              canRedo={temp.canRedo}
              features={temp.features}
              selectedTempId={selectedTempId}
              onToggle={() => {
                setDrawActive((v) => {
                  const next = !v;
                  if (!next) {
                    setDrawTool(null);
                    setSelectedTempId(null);
                  } else setDrawTool("line");
                  return next;
                });
              }}
              onTool={setDrawTool}
              onSnap={setSnap}
              onUndo={temp.undo}
              onRedo={temp.redo}
              onClear={temp.clear}
              onRemove={(id) => {
                temp.remove(id);
                if (selectedTempId === id) setSelectedTempId(null);
              }}
              onSelectTemp={setSelectedTempId}
              onUpdate={temp.update}
              onPersist={temp.persist}
              onImport={temp.importMany}
              onCopyAllFences={copyAllFencesToSketch}
              onActivateSketch={activateSketch}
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

// Prefix static /data paths with Vite base so GitHub Pages sub-paths work.
function withBase(path: string) {
  const base = (import.meta.env.BASE_URL || "/").replace(/\/$/, "");
  return `${base}${path}`;
}
