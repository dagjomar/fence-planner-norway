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

export function PropertyBoundariesToggle({
  checked,
  onChange,
  loading,
  error,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  loading?: boolean;
  error?: string | null;
}) {
  return (
    <div className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 shadow-sm">
      <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
        <input
          type="checkbox"
          className="rounded border-slate-300"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
        />
        Eiendomsgrenser
        {loading && <span className="font-normal text-slate-400">Laster …</span>}
      </label>
      {error && (
        <p className="mt-1 max-w-[14rem] text-[10px] leading-snug text-red-600" title={error}>
          Kunne ikke hente Matrikkel-data
        </p>
      )}
    </div>
  );
}
