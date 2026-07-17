import { useState } from "react";
import { BASEMAPS, type BasemapId } from "@/lib/mapConfig";

export type MapViewState = {
  center: [number, number];
  zoom: number;
  pitch: number;
  bearing: number;
};

function round(n: number, digits: number) {
  const f = 10 ** digits;
  return Math.round(n * f) / f;
}

/** Optional camera readout for copying into project.json. Hidden by default. */
export function MapViewInfo({ view }: { view: MapViewState | null }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const snippet =
    view &&
    JSON.stringify(
      {
        center: [round(view.center[0], 8), round(view.center[1], 8)],
        zoom: round(view.zoom, 2),
        pitch: round(view.pitch, 1),
        bearing: round(view.bearing, 1),
      },
      null,
      2,
    );

  async function copy() {
    if (!snippet) return;
    try {
      await navigator.clipboard.writeText(snippet);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 shadow-sm">
      <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
        <input
          type="checkbox"
          className="rounded border-slate-300"
          checked={open}
          onChange={(e) => setOpen(e.target.checked)}
        />
        Kart orientering
      </label>
      {open && (
        <div className="mt-1.5 border-t border-slate-100 pt-1.5">
          <div className="flex items-center justify-end">
            <button
              type="button"
              onClick={copy}
              disabled={!snippet}
              className="rounded px-1.5 py-0.5 text-[10px] font-medium text-slate-600 hover:bg-slate-100 disabled:opacity-40"
            >
              {copied ? "Kopiert" : "Kopier"}
            </button>
          </div>
          {snippet ? (
            <pre className="mt-0.5 max-w-[16rem] overflow-x-auto text-[10px] leading-snug text-slate-700">{snippet}</pre>
          ) : (
            <p className="text-[10px] text-slate-400">Venter på kart …</p>
          )}
          <p className="mt-1 text-[10px] text-slate-400">Ctrl+dra for pitch · lim inn i project.json → map</p>
        </div>
      )}
    </div>
  );
}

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

export function FenceExtrusionToggle({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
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
        3D-gjerde
      </label>
      <p className="mt-1 max-w-[14rem] text-[10px] leading-snug text-slate-400">
        Ekstruderer linjer til vegger (bruk pitch for perspektiv)
      </p>
    </div>
  );
}
