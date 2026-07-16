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
