import type { EditableFeature } from "@/types";
import { featureDetail, featureLabel, featureTypeIcon } from "@/lib/featureHelpers";

interface Props {
  features: EditableFeature[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onRemove: (id: string) => void;
}

export function FeatureListPanel({ features, selectedId, onSelect, onRemove }: Props) {
  const lines = features.filter((f) => f.geometry.type === "LineString");
  const points = features.filter((f) => f.geometry.type === "Point");

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-3">
      <div className="text-xs font-medium uppercase tracking-wide text-slate-500">Lag</div>
      <p className="mt-1 text-[11px] text-slate-500">
        {features.length} objekter · klikk for å velge og redigere
      </p>

      {lines.length > 0 && (
        <FeatureGroup
          title={`Gjerdelinjer (${lines.length})`}
          features={lines}
          selectedId={selectedId}
          onSelect={onSelect}
          onRemove={onRemove}
        />
      )}

      {points.length > 0 && (
        <FeatureGroup
          title={`Notater (${points.length})`}
          features={points}
          selectedId={selectedId}
          onSelect={onSelect}
          onRemove={onRemove}
        />
      )}

      {features.length === 0 && (
        <p className="mt-3 text-sm text-slate-400">Ingen objekter ennå. Tegn linjer eller punkter på kartet.</p>
      )}
    </div>
  );
}

function FeatureGroup({
  title,
  features,
  selectedId,
  onSelect,
  onRemove,
}: {
  title: string;
  features: EditableFeature[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onRemove: (id: string) => void;
}) {
  return (
    <div className="mt-3">
      <div className="text-[11px] font-medium text-slate-500">{title}</div>
      <ul className="mt-1 max-h-48 overflow-y-auto divide-y divide-slate-100 text-sm">
        {features.map((f) => {
          const isSelected = selectedId === f.id;
          const detail = featureDetail(f);
          return (
            <li
              key={f.id}
              className={`flex items-center justify-between gap-2 py-1.5 ${isSelected ? "-mx-2 rounded bg-teal-50 px-2" : ""}`}
            >
              <button
                type="button"
                onClick={() => onSelect(isSelected ? null : f.id)}
                className="min-w-0 flex-1 truncate text-left"
              >
                <span className="font-mono text-xs text-slate-400">{featureTypeIcon(f)}</span>{" "}
                {featureLabel(f)}
                {detail && <span className="ml-1 text-xs text-slate-500">· {detail}</span>}
              </button>
              <button
                onClick={() => onRemove(f.id)}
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
  );
}
