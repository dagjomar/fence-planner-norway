import type { TrendPoint } from "@/lib/dutch/progress";
import { plural } from "@/lib/dutch/format";
import { axisTicks } from "@/lib/dutch/chart";

/**
 * Fjorten søyler med heltallige akseverdier. Håndtegnet framfor et
 * diagrambibliotek fordi dette er den eneste grafen i appen, og recharts
 * ville mer enn doblet bundlestørrelsen for den.
 */
export function ActivityChart({ trend }: { trend: TrendPoint[] }) {
  const peak = Math.max(1, ...trend.map((point) => point.reviews));
  const ticks = axisTicks(peak);
  const top = ticks[ticks.length - 1];

  return (
    <div className="flex h-52 w-full gap-2">
      <div className="flex w-6 shrink-0 flex-col-reverse justify-between py-0 text-right text-[11px] tabular-nums text-slate-500">
        {ticks.map((tick) => (
          <span key={tick} className="-translate-y-1/2 leading-none first:translate-y-0">
            {tick}
          </span>
        ))}
      </div>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="relative flex-1">
          {ticks.map((tick) => (
            <div
              key={tick}
              className="absolute inset-x-0 border-t border-dashed border-slate-200"
              style={{ bottom: `${(tick / top) * 100}%` }}
            />
          ))}

          <div className="absolute inset-0 flex items-end gap-1">
            {trend.map((point) => (
              <div
                key={point.date}
                className="group relative flex h-full flex-1 items-end justify-center"
                title={`${point.label}: ${plural(point.reviews, "kort", "kort")}`}
              >
                <div
                  className="w-full rounded-t bg-teal-700 transition-colors group-hover:bg-teal-600"
                  style={{
                    height: point.reviews === 0 ? "2px" : `${(point.reviews / top) * 100}%`,
                    opacity: point.reviews === 0 ? 0.25 : 1,
                  }}
                />
              </div>
            ))}
          </div>
        </div>

        <div className="mt-1 flex gap-1">
          {trend.map((point) => (
            <span
              key={point.date}
              className="min-w-0 flex-1 truncate text-center text-[11px] tabular-nums text-slate-500"
            >
              {point.label}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
