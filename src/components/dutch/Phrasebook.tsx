import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { bucketOf, type ProgressState } from "@/lib/dutch/progress";
import type { DeckItem, Plan } from "@/lib/dutch/types";
import type { VoiceStatus } from "@/lib/dutch/speech";
import { BucketBadge, SpeakButton, VoiceNotice } from "./shared";

export function Phrasebook({
  items,
  plan,
  state,
  speak,
  voiceStatus,
}: {
  items: DeckItem[];
  plan: Plan;
  state: ProgressState;
  speak: (text: string) => void;
  voiceStatus: VoiceStatus;
}) {
  const [query, setQuery] = useState("");
  const [scenario, setScenario] = useState<string | null>(null);

  const scenarios = useMemo(() => {
    const seen = new Map<string, number>();
    for (const item of items) seen.set(item.scenario, (seen.get(item.scenario) ?? 0) + 1);
    return [...seen.entries()].map(([id, count]) => ({
      id,
      count,
      label: plan.scenarioLabels[id] ?? id,
    }));
  }, [items, plan.scenarioLabels]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return items.filter((item) => {
      if (scenario && item.scenario !== scenario) return false;
      if (!needle) return true;
      return (
        item.nl.toLowerCase().includes(needle) ||
        item.no.toLowerCase().includes(needle) ||
        (item.note?.toLowerCase().includes(needle) ?? false)
      );
    });
  }, [items, query, scenario]);

  const grouped = useMemo(() => {
    const groups = new Map<string, DeckItem[]>();
    for (const item of filtered) {
      const list = groups.get(item.scenario) ?? [];
      list.push(item);
      groups.set(item.scenario, list);
    }
    return [...groups.entries()];
  }, [filtered]);

  return (
    <div className="space-y-4">
      <VoiceNotice status={voiceStatus} />

      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
        <Input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Søk på nederlandsk eller norsk"
          className="pl-9"
        />
      </div>

      <div className="flex flex-wrap gap-1.5">
        <FilterChip active={scenario === null} onClick={() => setScenario(null)}>
          Alle ({items.length})
        </FilterChip>
        {scenarios.map((entry) => (
          <FilterChip
            key={entry.id}
            active={scenario === entry.id}
            onClick={() => setScenario(entry.id)}
          >
            {entry.label} ({entry.count})
          </FilterChip>
        ))}
      </div>

      {grouped.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-slate-500">
            Ingen treff på «{query}».
          </CardContent>
        </Card>
      ) : (
        grouped.map(([key, entries]) => (
          <Card key={key}>
            <CardContent className="p-0">
              <div className="border-b bg-slate-50 px-4 py-2.5">
                <h3 className="text-sm font-semibold text-slate-900">
                  {plan.scenarioLabels[key] ?? key}
                </h3>
              </div>
              <ul className="divide-y divide-slate-100">
                {entries.map((item) => (
                  <li key={item.id} className="flex items-start gap-3 px-4 py-3">
                    <SpeakButton text={item.nl} onSpeak={speak} status={voiceStatus} />
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-slate-900">{item.nl}</p>
                      <p className="text-sm text-slate-600">{item.no}</p>
                      {item.hint ? (
                        <p className="mt-0.5 text-xs text-slate-500">Uttale: {item.hint}</p>
                      ) : null}
                      {item.note ? (
                        <p className="mt-1 text-xs text-slate-500">{item.note}</p>
                      ) : null}
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <BucketBadge bucket={bucketOf(state.cards[item.id])} />
                      {item.mode === "receptive" ? (
                        <Badge variant="outline" className="border-sky-200 text-xs text-sky-700">
                          Gjenkjenne
                        </Badge>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        ))
      )}
    </div>
  );
}

function FilterChip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
        active
          ? "border-slate-900 bg-slate-900 text-white"
          : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50",
      )}
    >
      {children}
    </button>
  );
}
