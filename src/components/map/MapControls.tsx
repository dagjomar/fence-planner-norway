import { BASEMAPS, type BasemapId } from "@/lib/mapConfig";

export function BasemapSwitcher({ value, onChange }: { value: BasemapId; onChange: (v: BasemapId) => void }) {
  return (
    <div className="inline-flex rounded-md border border-slate-300 bg-white p-0.5 shadow-sm">
      {(Object.keys(BASEMAPS) as BasemapId[]).map((k) => (
        <button
          key={k}
          onClick={() => onChange(k)}
          className={`rounded px-2.5 py-1 text-xs font-medium ${value === k ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-50"}`}
        >
          {BASEMAPS[k].label}
        </button>
      ))}
    </div>
  );
}

export function LayerControls({
  layers,
  onChange,
}: {
  layers: Record<string, boolean>;
  onChange: (id: string, v: boolean) => void;
}) {
  const items: [string, string][] = [
    ["fences", "Planlagt gjerde"],
    ["properties", "Eiendomsgrenser"],
    ["annotations", "Notater"],
    ["temp", "Midlertidige skisser"],
  ];
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-3">
      <div className="text-xs font-medium uppercase tracking-wide text-slate-500">Lag</div>
      <ul className="mt-2 space-y-1.5 text-sm">
        {items.map(([k, label]) => (
          <li key={k}>
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={layers[k]}
                onChange={(e) => onChange(k, e.target.checked)}
              />
              <span>{label}</span>
            </label>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-[11px] text-slate-500">
        Publisert gjerdelag er skrivebeskyttet. Rediger via GeoJSON-filene i repoet.
      </p>
    </div>
  );
}

export function Legend() {
  const items = [
    { color: "#0f766e", label: "GL16" },
    { color: "#b45309", label: "GL18" },
    { color: "#6d28d9", label: "GL20" },
    { color: "#334155", label: "Delt grense" },
  ];
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-3 text-xs">
      <div className="font-medium uppercase tracking-wide text-slate-500">Tegnforklaring</div>
      <ul className="mt-2 grid grid-cols-2 gap-1.5">
        {items.map((i) => (
          <li key={i.label} className="flex items-center gap-2">
            <span className="inline-block h-1 w-6 rounded" style={{ background: i.color }} />
            <span>{i.label}</span>
          </li>
        ))}
      </ul>
      <ul className="mt-2 space-y-1 text-[11px] text-slate-600">
        <li><span className="mr-1 inline-block h-0.5 w-6 align-middle" style={{ background: "#334155" }} />Foreslått: heltrukken</li>
        <li><span className="mr-1 inline-block h-0.5 w-6 border-t border-dashed border-slate-700 align-middle" />Eksisterende: stiplet</li>
        <li><span className="mr-1 inline-block h-0.5 w-6 border-t border-dotted border-slate-700 align-middle" />Valgfri: prikket</li>
        <li>Dempet linje: ikke med i tilbud</li>
      </ul>
    </div>
  );
}
