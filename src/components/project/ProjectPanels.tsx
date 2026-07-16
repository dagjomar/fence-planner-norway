import type { FenceCollection } from "@/types";
import { officialLengthMetres, projectTotals, formatMetres } from "@/lib/measurements";

export function ProjectSummary({ fences }: { fences: FenceCollection }) {
  const t = projectTotals(fences.features);
  return (
    <section className="rounded-lg border border-slate-200 bg-white p-4">
      <h3 className="text-sm font-semibold text-slate-900">Sammendrag</h3>
      <dl className="mt-3 space-y-1.5 text-sm">
        <Row label="Total lengde" value={formatMetres(t.total)} bold />
        <Row label="Med i tilbud" value={formatMetres(t.inQuote)} />
        <Row label="Felles grenser" value={formatMetres(t.shared)} />
        <Row label="Med lys" value={formatMetres(t.withLighting)} />
        <Row label="Antall segmenter" value={String(t.segmentCount)} />
      </dl>
      <div className="mt-4">
        <div className="text-xs font-medium uppercase tracking-wide text-slate-500">Per eiendom</div>
        <dl className="mt-1 space-y-1 text-sm">
          {Object.entries(t.byProperty).map(([k, v]) => (
            <Row key={k} label={k} value={formatMetres(v)} />
          ))}
        </dl>
      </div>
      <div className="mt-4">
        <div className="text-xs font-medium uppercase tracking-wide text-slate-500">Per gjerdetype</div>
        <dl className="mt-1 space-y-1 text-sm">
          {Object.entries(t.byType).map(([k, v]) => (
            <Row key={k} label={k} value={formatMetres(v)} />
          ))}
        </dl>
      </div>
    </section>
  );
}

function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <dt className="text-slate-600">{label}</dt>
      <dd className={`tabular-nums ${bold ? "font-semibold text-slate-900" : "text-slate-800"}`}>{value}</dd>
    </div>
  );
}

export function SegmentTable({
  fences,
  onSelect,
  selectedId,
}: {
  fences: FenceCollection;
  onSelect: (id: string) => void;
  selectedId: string | null;
}) {
  const rows = fences.features.map((f) => ({ f, len: officialLengthMetres(f) }));
  const total = rows.reduce((s, r) => s + r.len, 0);
  return (
    <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
      <div className="border-b border-slate-200 px-4 py-2.5">
        <h3 className="text-sm font-semibold text-slate-900">Segmenttabell</h3>
      </div>
      <div className="max-h-[400px] overflow-auto">
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-3 py-2">Nr</th>
              <th className="px-3 py-2">Strekning</th>
              <th className="px-3 py-2">Eiendom</th>
              <th className="px-3 py-2 text-right">Lengde</th>
              <th className="px-3 py-2">Type</th>
              <th className="px-3 py-2">Lys</th>
              <th className="px-3 py-2">Status</th>
              <th className="px-3 py-2">Tilbud</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map(({ f, len }) => (
              <tr
                key={f.id}
                onClick={() => onSelect(f.id)}
                className={`cursor-pointer hover:bg-slate-50 ${selectedId === f.id ? "bg-teal-50" : ""}`}
              >
                <td className="px-3 py-2 font-mono text-xs">{f.properties.segmentNumber}</td>
                <td className="px-3 py-2">{f.properties.name}</td>
                <td className="px-3 py-2">{f.properties.responsibleProperty}</td>
                <td className="px-3 py-2 text-right tabular-nums">{formatMetres(len)}</td>
                <td className="px-3 py-2 text-xs text-slate-600">{f.properties.fenceType}</td>
                <td className="px-3 py-2">{f.properties.lighting ? "●" : ""}</td>
                <td className="px-3 py-2 text-xs">{f.properties.status === "existing" ? "Eksisterende" : f.properties.status === "optional" ? "Valgfri" : "Foreslått"}</td>
                <td className="px-3 py-2">{f.properties.includeInQuote ? "✓" : "—"}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-slate-300 bg-slate-50 font-semibold">
              <td colSpan={3} className="px-3 py-2 text-right">Total</td>
              <td className="px-3 py-2 text-right tabular-nums">{formatMetres(total)}</td>
              <td colSpan={4} />
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
