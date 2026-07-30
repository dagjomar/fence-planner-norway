import { useMemo } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import {
  activityTrend,
  computeStreak,
  countBuckets,
  currentUnit,
  daysUntilDeparture,
  isoDate,
  newCardAllowance,
  paceStatus,
  readiness,
  type ProgressState,
} from "@/lib/dutch/progress";
import { formatCountdown, formatMinutes, plural } from "@/lib/dutch/format";
import type { DeckItem, Plan } from "@/lib/dutch/types";
import { BucketBar, StatCard } from "./shared";

const PACE_COPY: Record<
  ReturnType<typeof paceStatus>["status"],
  { tone: "default" | "positive" | "warning"; text: string }
> = {
  foran: {
    tone: "positive",
    text: "Du ligger foran skjema. Bruk overskuddet på rollespill og lytting framfor flere nye kort.",
  },
  "i rute": {
    tone: "default",
    text: "Du følger planen. Fortsett med samme daglige rytme – det er jevnheten som gjør jobben.",
  },
  bakpå: {
    tone: "warning",
    text: "Beredskapen henger etter tiden. Ta kortøkten og uttaledrillen hver dag, og hopp heller over lytting og rollespill.",
  },
};

export function Dashboard({
  items,
  plan,
  state,
  onStartSession,
}: {
  items: DeckItem[];
  plan: Plan;
  state: ProgressState;
  onStartSession: () => void;
}) {
  const now = new Date();
  const unit = currentUnit(state.startDate, now, plan.weeks.length);
  const week = plan.weeks.find((entry) => entry.unit === unit) ?? plan.weeks[0];

  const productive = useMemo(() => items.filter((item) => item.mode === "productive"), [items]);
  const counts = useMemo(
    () =>
      countBuckets(
        productive.map((item) => item.id),
        state.cards,
      ),
    [productive, state.cards],
  );
  const allCounts = useMemo(
    () =>
      countBuckets(
        items.map((item) => item.id),
        state.cards,
      ),
    [items, state.cards],
  );

  const streak = computeStreak(state.days, now);
  const daysLeft = daysUntilDeparture(state.departureDate, now);
  const today = state.days[isoDate(now)];
  const pace = paceStatus(counts, state, now);
  const trend = useMemo(() => activityTrend(state.days, 14, new Date()), [state.days]);
  const dueNow = useDueCount(items, state, unit);

  const scenarios = useMemo(() => {
    const groups = new Map<string, string[]>();
    for (const item of items) {
      const list = groups.get(item.scenario) ?? [];
      list.push(item.id);
      groups.set(item.scenario, list);
    }
    return [...groups.entries()]
      .map(([scenario, ids]) => {
        const bucket = countBuckets(ids, state.cards);
        return {
          scenario,
          label: plan.scenarioLabels[scenario] ?? scenario,
          score: readiness(bucket),
          total: bucket.total,
        };
      })
      .sort((a, b) => b.score - a.score);
  }, [items, state.cards, plan.scenarioLabels]);

  const paceCopy = PACE_COPY[pace.status];

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Til avreise"
          value={formatCountdown(daysLeft)}
          hint={state.departureDate}
          tone={daysLeft >= 0 && daysLeft <= 7 ? "warning" : "default"}
        />
        <StatCard
          label="Beredskap"
          value={`${readiness(counts)} %`}
          hint={`${counts.sitter} av ${counts.total} fraser sitter`}
          tone={paceCopy.tone}
        />
        <StatCard
          label="Dager på rad"
          value={plural(streak, "dag", "dager")}
          hint={streak === 0 ? "Ta dagens økt for å starte" : "Ikke bryt kjeden"}
          tone={streak >= 3 ? "positive" : "default"}
        />
        <StatCard
          label="I dag"
          value={plural(today?.reviews ?? 0, "kort", "kort")}
          hint={formatMinutes(today?.seconds ?? 0)}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="pb-3">
            <CardTitle>Dagens økt</CardTitle>
            <CardDescription>
              Uke {week.unit} – {week.title}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onStartSession}
                className="inline-flex h-10 items-center justify-center rounded-md bg-primary px-6 text-sm font-medium text-primary-foreground shadow transition-colors hover:bg-primary/90"
              >
                {dueNow > 0 ? `Øv ${dueNow} kort` : "Åpne øvingsøkt"}
              </button>
              <span className="text-sm text-slate-500">
                {newCardAllowance(state, now) === 0
                  ? daysLeft >= 0 && daysLeft <= 3
                    ? "Ingen nye kort de siste dagene før avreise – nå gjelder repetisjon"
                    : "Dagens kvote nye kort er brukt opp"
                  : `${plural(newCardAllowance(state, now), "nytt kort", "nye kort")} igjen i dag`}
              </span>
            </div>

            <div
              className={
                paceCopy.tone === "warning"
                  ? "rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
                  : paceCopy.tone === "positive"
                    ? "rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
                    : "rounded-lg border bg-slate-50 px-4 py-3 text-sm text-slate-700"
              }
            >
              {paceCopy.text}
            </div>

            <ul className="space-y-2">
              {plan.dailyRoutine.map((block) => (
                <li
                  key={block.id}
                  className="flex items-start gap-3 rounded-lg border border-slate-100 px-3 py-2.5"
                >
                  <span className="mt-0.5 w-12 shrink-0 text-sm font-medium tabular-nums text-slate-900">
                    {block.minutes} min
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-sm font-medium text-slate-900">
                      <span>{block.label}</span>
                      {block.required ? (
                        <Badge variant="secondary" className="bg-slate-900 text-white">
                          Ufravikelig
                        </Badge>
                      ) : null}
                    </div>
                    <p className="text-xs text-slate-500">{block.detail}</p>
                  </div>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle>Kortstokken</CardTitle>
            <CardDescription>{allCounts.total} kort totalt</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div>
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-500">
                Fraser du skal kunne si
              </p>
              <BucketBar counts={counts} />
            </div>
            <div>
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-500">
                Hele kortstokken
              </p>
              <BucketBar counts={allCounts} />
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle>Siste to uker</CardTitle>
            <CardDescription>
              Jevnhet betyr mer enn lengde. Spredte økter slår skippertak.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={trend} margin={{ top: 4, right: 4, bottom: 0, left: -24 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: "#64748b" }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: "#64748b" }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: "#f1f5f9" }}
                    contentStyle={{ fontSize: 12, borderRadius: 8 }}
                    formatter={(value: number) => [`${value}`, "kort"]}
                  />
                  <Bar dataKey="reviews" fill="#0f766e" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle>Beredskap per situasjon</CardTitle>
            <CardDescription>
              Målet er situasjonene du faktisk havner i, ikke et CEFR-nivå.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {scenarios.map((entry) => (
              <div key={entry.scenario}>
                <div className="mb-1 flex items-baseline justify-between gap-2">
                  <span className="text-sm text-slate-700">{entry.label}</span>
                  <span className="text-xs tabular-nums text-slate-500">
                    {entry.score} % av {entry.total}
                  </span>
                </div>
                <Progress value={entry.score} className="h-1.5" />
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function useDueCount(items: DeckItem[], state: ProgressState, unit: number): number {
  return useMemo(() => {
    const now = Date.now();
    let due = 0;
    for (const item of items) {
      const card = state.cards[item.id];
      if (!card || card.stage === "new") continue;
      if (new Date(card.due).getTime() <= now) due += 1;
    }
    return due + Math.min(newCardAllowance(state), countNew(items, state, unit));
  }, [items, state, unit]);
}

function countNew(items: DeckItem[], state: ProgressState, unit: number): number {
  return items.filter(
    (item) => item.unit <= unit && (!state.cards[item.id] || state.cards[item.id].stage === "new"),
  ).length;
}
