import { useRef, useState } from "react";
import type { EditableFeature } from "@/types";
import { calculatedLengthMetres, formatMetres } from "@/lib/measurements";
import { isLineFeature, isPointFeature } from "@/lib/featureHelpers";
import { validateGeoJsonImport } from "@/lib/geojson";

interface Props {
  tool: "line" | "point" | null;
  snap: boolean;
  canUndo: boolean;
  canRedo: boolean;
  selectedFeature: EditableFeature | undefined;
  onTool: (t: "line" | "point" | null) => void;
  onSnap: (v: boolean) => void;
  onUndo: () => void;
  onRedo: () => void;
  onUpdate: (id: string, patch: Record<string, unknown>) => void;
  onDeselect: () => void;
  onExport: () => void;
  onImport: (features: EditableFeature[]) => void;
  onResetToStatic: () => void;
  features: EditableFeature[];
}

const OWNER_OPTIONS = ["GL16", "GL18", "GL20", "Delt"];
const STATUS_OPTIONS = [
  { value: "proposed", label: "Foreslått" },
  { value: "existing", label: "Eksisterende" },
  { value: "optional", label: "Valgfri" },
];
const IMPORTANCE_OPTIONS = [
  { value: "low", label: "Lav" },
  { value: "medium", label: "Middels" },
  { value: "high", label: "Høy" },
];
const CATEGORY_OPTIONS = [
  "terrain", "gate", "connection", "foundation", "existing-structure",
  "clarification-needed", "supplier", "dovre-municipality",
];

export function FeatureEditorPanel(p: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [importErr, setImportErr] = useState<string | null>(null);
  const [showImportConfirm, setShowImportConfirm] = useState(false);
  const [pendingImport, setPendingImport] = useState<EditableFeature[] | null>(null);

  function handleImportFile(file: File) {
    file.text().then((text) => {
      const res = validateGeoJsonImport(text);
      if (!res.ok) {
        setImportErr(res.error ?? "Ugyldig fil");
        return;
      }
      setImportErr(null);
      setPendingImport(res.features);
      setShowImportConfirm(true);
    });
  }

  function confirmImport() {
    if (pendingImport) p.onImport(pendingImport);
    setPendingImport(null);
    setShowImportConfirm(false);
  }

  return (
    <div className="flex flex-col gap-4">
      <section className="rounded-lg border border-slate-200 bg-white p-4">
        <h3 className="text-sm font-semibold text-slate-900">Tegneverktøy</h3>
        <div className="mt-3 flex flex-wrap gap-1.5">
          <ToolBtn active={p.tool === "line"} onClick={() => p.onTool(p.tool === "line" ? null : "line")}>
            Tegn linje
          </ToolBtn>
          <ToolBtn active={p.tool === "point"} onClick={() => p.onTool(p.tool === "point" ? null : "point")}>
            Legg til punkt
          </ToolBtn>
          <ToolBtn onClick={p.onUndo} disabled={!p.canUndo}>Angre</ToolBtn>
          <ToolBtn onClick={p.onRedo} disabled={!p.canRedo}>Gjør om</ToolBtn>
        </div>
        <label className="mt-3 flex items-center gap-2 text-xs text-slate-700">
          <input type="checkbox" checked={p.snap} onChange={(e) => p.onSnap(e.target.checked)} />
          Fest til andre punkter
        </label>
        <p className="mt-2 text-xs text-slate-500">
          Klikk for å legge til punkter. Dobbelklikk avslutter linje. Dra punkter for å flytte. Esc avbryter.
        </p>
      </section>

      {p.selectedFeature ? (
        <FeaturePropertiesEditor
          feature={p.selectedFeature}
          onUpdate={(patch) => p.onUpdate(p.selectedFeature!.id, patch)}
          onClose={p.onDeselect}
        />
      ) : (
        <section className="rounded-lg border border-dashed border-slate-200 bg-white p-4 text-sm text-slate-500">
          Velg et objekt i listen eller på kartet for å redigere egenskaper.
        </section>
      )}

      <section className="rounded-lg border border-slate-200 bg-white p-4">
        <h3 className="text-sm font-semibold text-slate-900">Eksport / import</h3>
        <div className="mt-3 flex flex-wrap gap-1.5">
          <SmallBtn onClick={p.onExport} disabled={p.features.length === 0}>
            Eksporter GeoJSON
          </SmallBtn>
          <SmallBtn onClick={() => fileRef.current?.click()}>Importer GeoJSON</SmallBtn>
          <SmallBtn onClick={p.onResetToStatic}>Tilbakestill til original</SmallBtn>
        </div>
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
        {importErr && <p className="mt-2 text-xs text-rose-600">Import feilet: {importErr}</p>}
        {showImportConfirm && pendingImport && (
          <div className="mt-3 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm">
            <p className="text-amber-900">
              Erstatte alle {p.features.length} objekter med {pendingImport.length} importerte?
            </p>
            <div className="mt-2 flex gap-2">
              <button onClick={confirmImport} className="rounded-md bg-amber-700 px-3 py-1 text-xs font-medium text-white hover:bg-amber-800">
                Erstatt alt
              </button>
              <button onClick={() => { setShowImportConfirm(false); setPendingImport(null); }} className="rounded-md border border-slate-300 px-3 py-1 text-xs font-medium text-slate-700 hover:bg-white">
                Avbryt
              </button>
            </div>
          </div>
        )}
        <p className="mt-2 text-[11px] text-slate-500">
          Eksporter redigert tilstand som GeoJSON. Last opp filen i repoet for å gjøre endringene permanente.
        </p>
      </section>
    </div>
  );
}

function FeaturePropertiesEditor({
  feature,
  onUpdate,
  onClose,
}: {
  feature: EditableFeature;
  onUpdate: (patch: Record<string, unknown>) => void;
  onClose: () => void;
}) {
  if (isLineFeature(feature)) {
    const len = calculatedLengthMetres(feature.geometry.coordinates);
    const p = feature.properties;
    return (
      <section className="rounded-lg border border-teal-200 bg-teal-50/30 p-4">
        <EditorHeader title="Gjerdesegment" onClose={onClose} />
        <div className="mt-3 space-y-3">
          <Field label="Navn">
            <input type="text" value={str(p.name)} onChange={(e) => onUpdate({ name: e.target.value })} className={inputCls} />
          </Field>
          <Field label="Segmentnummer">
            <input type="text" value={str(p.segmentNumber)} onChange={(e) => onUpdate({ segmentNumber: e.target.value })} className={inputCls} />
          </Field>
          <Field label="Ansvarlig eiendom">
            <select value={str(p.responsibleProperty)} onChange={(e) => onUpdate({ responsibleProperty: e.target.value })} className={inputCls}>
              <option value="">— Velg —</option>
              {OWNER_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
            </select>
          </Field>
          <Field label="Status">
            <select value={str(p.status) || "proposed"} onChange={(e) => onUpdate({ status: e.target.value })} className={inputCls}>
              {STATUS_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </Field>
          <Field label="Gjerdetype">
            <input type="text" value={str(p.fenceType)} onChange={(e) => onUpdate({ fenceType: e.target.value })} className={inputCls} />
          </Field>
          <Field label="Høyde (cm)">
            <input type="number" min={0} value={num(p.heightCm)} onChange={(e) => onUpdate({ heightCm: e.target.value === "" ? 0 : Number(e.target.value) })} className={inputCls} />
          </Field>
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" checked={p.lighting === true} onChange={(e) => onUpdate({ lighting: e.target.checked })} />
            Med lys
          </label>
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" checked={p.includeInQuote !== false} onChange={(e) => onUpdate({ includeInQuote: e.target.checked })} />
            Med i tilbud
          </label>
          <Field label="Beskrivelse">
            <textarea value={str(p.description)} onChange={(e) => onUpdate({ description: e.target.value })} rows={3} className={inputCls} />
          </Field>
          <p className="text-xs text-slate-500">Kartberegnet lengde: {formatMetres(len)}</p>
        </div>
      </section>
    );
  }

  if (isPointFeature(feature)) {
    const p = feature.properties;
    return (
      <section className="rounded-lg border border-teal-200 bg-teal-50/30 p-4">
        <EditorHeader title="Notat" onClose={onClose} />
        <div className="mt-3 space-y-3">
          <Field label="Tittel">
            <input type="text" value={str(p.title)} onChange={(e) => onUpdate({ title: e.target.value })} className={inputCls} autoFocus />
          </Field>
          <Field label="Tekst">
            <textarea value={str(p.text)} onChange={(e) => onUpdate({ text: e.target.value })} rows={4} className={inputCls} />
          </Field>
          <Field label="Kategori">
            <select value={str(p.category)} onChange={(e) => onUpdate({ category: e.target.value })} className={inputCls}>
              {CATEGORY_OPTIONS.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </Field>
          <Field label="Viktighet">
            <select value={str(p.importance) || "medium"} onChange={(e) => onUpdate({ importance: e.target.value })} className={inputCls}>
              {IMPORTANCE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </Field>
        </div>
      </section>
    );
  }

  return null;
}

function EditorHeader({ title, onClose }: { title: string; onClose: () => void }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <div className="text-xs font-medium uppercase tracking-wide text-slate-500">{title}</div>
      <button type="button" onClick={onClose} className="rounded p-1 text-xs text-slate-400 hover:bg-white hover:text-slate-700" aria-label="Lukk">
        ✕
      </button>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="text-xs font-medium text-slate-600">{label}</span>
      <div className="mt-1">{children}</div>
    </label>
  );
}

function ToolBtn({ children, onClick, active, disabled }: { children: React.ReactNode; onClick: () => void; active?: boolean; disabled?: boolean }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`rounded-md px-2.5 py-1 text-xs font-medium disabled:opacity-40 ${active ? "bg-slate-900 text-white" : "border border-slate-300 text-slate-700 hover:bg-slate-50"}`}
    >
      {children}
    </button>
  );
}

function SmallBtn(props: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button {...props} className="rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40" />;
}

const inputCls = "w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm";

function str(v: unknown): string {
  return typeof v === "string" ? v : v == null ? "" : String(v);
}

function num(v: unknown): number | "" {
  return typeof v === "number" ? v : "";
}
