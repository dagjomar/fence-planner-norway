import type { TempFeature } from "@/types";
import { calculatedLengthMetres, formatMetres } from "@/lib/measurements";
import { downloadGeoJson, todayIsoDate, toFeatureCollection, validateGeoJsonImport } from "@/lib/geojson";
import { useRef, useState } from "react";

interface Props {
  active: boolean;
  tool: "line" | "point" | null;
  snap: boolean;
  canUndo: boolean;
  canRedo: boolean;
  features: TempFeature[];
  onToggle: () => void;
  onTool: (t: "line" | "point" | null) => void;
  onSnap: (v: boolean) => void;
  onUndo: () => void;
  onRedo: () => void;
  onClear: () => void;
  onRemove: (id: string) => void;
  onPersist: () => void;
  onImport: (fs: TempFeature[]) => void;
}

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
      p.onImport(res.features);
    });
  }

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
            Klikk for å legge til punkter. Dobbelklikk for å avslutte linjen. Esc avbryter.
          </p>
        </>
      )}

      {p.features.length > 0 && (
        <div className="mt-4">
          <div className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Midlertidige objekter ({p.features.length})
          </div>
          <ul className="mt-1 divide-y divide-slate-100 text-sm">
            {p.features.map((f) => {
              const len = f.geometry.type === "LineString" ? calculatedLengthMetres(f.geometry.coordinates) : 0;
              return (
                <li key={f.id} className="flex items-center justify-between gap-2 py-1.5">
                  <span className="truncate">
                    <span className="font-mono text-xs text-slate-500">{f.geometry.type === "LineString" ? "L" : "P"}</span>{" "}
                    {f.properties.name ?? f.id}
                    {f.geometry.type === "LineString" && <span className="ml-1 text-xs text-slate-500">· {formatMetres(len)}</span>}
                  </span>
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

      <div className="mt-4 flex flex-wrap gap-1.5">
        <SmallBtn onClick={p.onPersist} disabled={p.features.length === 0}>Lagre i nettleseren</SmallBtn>
        <SmallBtn
          onClick={() => downloadGeoJson(`gjerdeplan-midlertidig-${todayIsoDate()}.geojson`, toFeatureCollection(p.features))}
          disabled={p.features.length === 0}
        >
          Eksporter GeoJSON
        </SmallBtn>
        <SmallBtn
          onClick={() => navigator.clipboard.writeText(JSON.stringify(toFeatureCollection(p.features), null, 2))}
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
