import type { OwnerCode, TempFeature } from "@/types";
import { calculatedLengthMetres, formatMetres } from "@/lib/measurements";
import { downloadGeoJson, tempFeaturesToExport, todayIsoDate, validateGeoJsonImport } from "@/lib/geojson";
import { useRef, useState } from "react";

interface Props {
  active: boolean;
  tool: "line" | "point" | null;
  snap: boolean;
  canUndo: boolean;
  canRedo: boolean;
  features: TempFeature[];
  selectedTempId: string | null;
  onToggle: () => void;
  onTool: (t: "line" | "point" | null) => void;
  onSnap: (v: boolean) => void;
  onUndo: () => void;
  onRedo: () => void;
  onClear: () => void;
  onRemove: (id: string) => void;
  onSelectTemp: (id: string | null) => void;
  onUpdate: (id: string, patch: Partial<TempFeature["properties"]>) => void;
  onPersist: () => void;
  onImport: (fs: TempFeature[]) => void;
  onCopyAllFences: () => void;
  onActivateSketch: () => void;
}

const OWNER_OPTIONS: { value: OwnerCode; label: string }[] = [
  { value: "GL16", label: "GL16" },
  { value: "GL18", label: "GL18" },
  { value: "GL20", label: "GL20" },
  { value: "Delt", label: "Delt grense" },
];

export function DrawingToolbar(p: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [importErr, setImportErr] = useState<string | null>(null);

  function handleImportFile(file: File) {
    file.text().then((text) => {
      const res = validateGeoJsonImport(text);
      if (!res.ok) {
        setImportErr(res.error ?? "Ugyldig fil");
        return;
      }
      setImportErr(null);
      p.onActivateSketch();
      p.onImport(res.features);
    });
  }

  const selected = p.selectedTempId ? p.features.find((f) => f.id === p.selectedTempId) : undefined;

  return (
    <section className="rounded-lg border border-slate-200 bg-white p-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-slate-900">Mål og skisser alternativer</h3>
        <button
          onClick={p.onToggle}
          className={`rounded-md px-2.5 py-1 text-xs font-medium ${p.active ? "bg-rose-600 text-white" : "border border-slate-300 text-slate-700 hover:bg-slate-50"}`}
        >
          {p.active ? "Avslutt" : "Start skisselag"}
        </button>
      </div>

      {p.active && (
        <>
          <div className="mt-3 rounded-md bg-rose-50 p-2 text-xs text-rose-800">
            Du arbeider nå i et midlertidig skisselag. Det publiserte gjerdelaget endres ikke.
          </div>

          <div className="mt-3 flex flex-wrap gap-1.5">
            <ToolBtn active={p.tool === "line"} onClick={() => p.onTool(p.tool === "line" ? null : "line")}>Tegn linje</ToolBtn>
            <ToolBtn active={p.tool === "point"} onClick={() => p.onTool(p.tool === "point" ? null : "point")}>Punktnotat</ToolBtn>
            <ToolBtn onClick={p.onUndo} disabled={!p.canUndo}>Angre</ToolBtn>
            <ToolBtn onClick={p.onRedo} disabled={!p.canRedo}>Gjør om</ToolBtn>
            <ToolBtn onClick={p.onClear} disabled={p.features.length === 0}>Tøm</ToolBtn>
          </div>

          <label className="mt-3 flex items-center gap-2 text-xs text-slate-700">
            <input type="checkbox" checked={p.snap} onChange={(e) => p.onSnap(e.target.checked)} />
            Fest til eksisterende gjerdepunkter
          </label>

          <p className="mt-2 text-xs text-slate-500">
            Klikk for å legge til punkter. Dobbelklikk for å avslutte linjen. Esc avbryter tegning eller redigering.
          </p>
        </>
      )}

      {p.features.length > 0 && (
        <div className="mt-4">
          <div className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Midlertidige objekter ({p.features.length})
          </div>
          <p className="mt-1 text-[11px] text-slate-500">
            Klikk en linje for å redigere geometri og metadata.
          </p>
          <ul className="mt-1 divide-y divide-slate-100 text-sm">
            {p.features.map((f) => {
              const len = f.geometry.type === "LineString" ? calculatedLengthMetres(f.geometry.coordinates) : 0;
              const isSelected = p.selectedTempId === f.id;
              return (
                <li key={f.id} className={`flex items-center justify-between gap-2 py-1.5 ${isSelected ? "bg-rose-50 -mx-2 px-2 rounded" : ""}`}>
                  <button
                    type="button"
                    onClick={() => p.onSelectTemp(isSelected ? null : f.id)}
                    className="min-w-0 flex-1 truncate text-left"
                  >
                    <span className="font-mono text-xs text-slate-500">{f.geometry.type === "LineString" ? "L" : "P"}</span>{" "}
                    {f.properties.relatedProperty && (
                      <span className="mr-1 rounded bg-slate-100 px-1 font-mono text-[10px] text-slate-600">
                        {f.properties.relatedProperty}
                      </span>
                    )}
                    {f.properties.name ?? f.id}
                    {f.geometry.type === "Point" && f.properties.note && (
                      <span className="ml-1 text-xs text-slate-500">· {f.properties.note}</span>
                    )}
                    {f.geometry.type === "LineString" && <span className="ml-1 text-xs text-slate-500">· {formatMetres(len)}</span>}
                  </button>
                  <button
                    onClick={() => p.onRemove(f.id)}
                    aria-label={`Slett ${f.id}`}
                    className="rounded p-1 text-xs text-slate-400 hover:bg-slate-100 hover:text-rose-600"
                  >
                    ✕
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {selected && (
        <TempFeatureEditor
          feature={selected}
          onUpdate={(patch) => p.onUpdate(selected.id, patch)}
          onClose={() => p.onSelectTemp(null)}
        />
      )}

      <div className="mt-4 flex flex-wrap gap-1.5">
        <SmallBtn onClick={p.onCopyAllFences}>Kopier alle segmenter</SmallBtn>
        <SmallBtn onClick={p.onPersist} disabled={p.features.length === 0}>Lagre i nettleseren</SmallBtn>
        <SmallBtn
          onClick={() => downloadGeoJson(`gjerdeplan-midlertidig-${todayIsoDate()}.geojson`, tempFeaturesToExport(p.features))}
          disabled={p.features.length === 0}
        >
          Eksporter GeoJSON
        </SmallBtn>
        <SmallBtn
          onClick={() => navigator.clipboard.writeText(JSON.stringify(tempFeaturesToExport(p.features), null, 2))}
          disabled={p.features.length === 0}
        >
          Kopier GeoJSON
        </SmallBtn>
        <SmallBtn onClick={() => fileRef.current?.click()}>Importer GeoJSON</SmallBtn>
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
      <p className="mt-2 text-[11px] text-slate-500">
        Lagring i nettleseren er kun tilgjengelig på denne enheten og i denne nettleseren.
      </p>
    </section>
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

function TempFeatureEditor({
  feature,
  onUpdate,
  onClose,
}: {
  feature: TempFeature;
  onUpdate: (patch: Partial<TempFeature["properties"]>) => void;
  onClose: () => void;
}) {
  const len = feature.geometry.type === "LineString" ? calculatedLengthMetres(feature.geometry.coordinates) : 0;

  const isPoint = feature.geometry.type === "Point";

  return (
    <div className="mt-4 rounded-md border border-rose-200 bg-rose-50/50 p-3">
      <div className="flex items-center justify-between gap-2">
        <div className="text-xs font-medium uppercase tracking-wide text-slate-500">
          {isPoint ? "Punktnotat" : "Rediger objekt"}
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded p-1 text-xs text-slate-400 hover:bg-white hover:text-slate-700"
          aria-label="Lukk redigering"
        >
          ✕
        </button>
      </div>

      <div className="mt-3 space-y-3">
        {isPoint && (
          <Field label="Notat">
            <textarea
              value={feature.properties.note ?? ""}
              onChange={(e) => onUpdate({ note: e.target.value })}
              rows={3}
              placeholder="Beskriv hva dette punktet markerer …"
              className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm"
              autoFocus
            />
          </Field>
        )}

        <Field label="Navn">
          <input
            type="text"
            value={feature.properties.name ?? ""}
            onChange={(e) => onUpdate({ name: e.target.value })}
            className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm"
          />
        </Field>

        <Field label="Ansvarlig eiendom">
          <select
            value={feature.properties.relatedProperty ?? ""}
            onChange={(e) => onUpdate({ relatedProperty: e.target.value || undefined })}
            className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm"
          >
            <option value="">— Velg —</option>
            {OWNER_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </Field>

        {feature.geometry.type === "LineString" && (
          <>
            <Field label="Gjerdetype">
              <input
                type="text"
                value={feature.properties.fenceType ?? ""}
                onChange={(e) => onUpdate({ fenceType: e.target.value || undefined })}
                placeholder="f.eks. vinyl-picket"
                className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm"
              />
            </Field>

            <Field label="Høyde (cm)">
              <input
                type="number"
                min={0}
                value={feature.properties.heightCm ?? ""}
                onChange={(e) => {
                  const v = e.target.value;
                  onUpdate({ heightCm: v === "" ? undefined : Number(v) });
                }}
                className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm"
              />
            </Field>

            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={feature.properties.lighting ?? false}
                onChange={(e) => onUpdate({ lighting: e.target.checked })}
              />
              Med lys
            </label>

            <p className="text-xs text-slate-500">Kartberegnet lengde: {formatMetres(len)}</p>
          </>
        )}

        {!isPoint && (
          <Field label="Notat">
            <textarea
              value={feature.properties.note ?? ""}
              onChange={(e) => onUpdate({ note: e.target.value })}
              rows={2}
              className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm"
            />
          </Field>
        )}

        {isPoint && (
          <p className="text-xs text-slate-500">Klikk og dra punktet på kartet for å flytte det.</p>
        )}
      </div>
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
