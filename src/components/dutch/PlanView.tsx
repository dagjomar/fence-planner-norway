import { CheckCircle2, Circle, Target } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { currentUnit, type ProgressState } from "@/lib/dutch/progress";
import type { Plan } from "@/lib/dutch/types";

export function PlanView({
  plan,
  state,
  onToggleTask,
}: {
  plan: Plan;
  state: ProgressState;
  onToggleTask: (taskId: string) => void;
}) {
  const unit = currentUnit(state.startDate, new Date(), plan.weeks.length);
  const done = new Set(state.tasksDone);

  return (
    <div className="space-y-4">
      <Card className="border-slate-900 bg-slate-900 text-white">
        <CardContent className="flex items-start gap-3 py-5">
          <Target className="mt-0.5 size-5 shrink-0 text-slate-400" />
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Målet</p>
            <p className="mt-1 text-sm leading-relaxed">{plan.goal}</p>
          </div>
        </CardContent>
      </Card>

      {plan.weeks.map((week) => {
        const total = week.tasks.length;
        const completed = week.tasks.filter((task) => done.has(task.id)).length;
        const isCurrent = week.unit === unit;
        const isPast = week.unit < unit;

        return (
          <Card
            key={week.unit}
            className={cn(
              isCurrent && "border-emerald-300 ring-1 ring-emerald-200",
              isPast && !isCurrent && "opacity-75",
            )}
          >
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-center gap-2">
                <CardTitle>
                  Uke {week.unit} – {week.title}
                </CardTitle>
                {isCurrent ? <Badge className="bg-emerald-600 text-white">Denne uken</Badge> : null}
                {isPast ? <Badge variant="secondary">Passert</Badge> : null}
              </div>
              <CardDescription>{week.goal}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="rounded-lg bg-slate-50 px-3 py-2.5 text-sm text-slate-600">
                {week.why}
              </p>

              <div className="flex items-center gap-3">
                <Progress value={(completed / Math.max(1, total)) * 100} className="h-1.5" />
                <span className="shrink-0 text-xs tabular-nums text-slate-500">
                  {completed} / {total}
                </span>
              </div>

              <ul className="space-y-1">
                {week.tasks.map((task) => {
                  const checked = done.has(task.id);
                  return (
                    <li key={task.id}>
                      <button
                        type="button"
                        onClick={() => onToggleTask(task.id)}
                        className="flex w-full items-start gap-2.5 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-slate-50"
                      >
                        {checked ? (
                          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" />
                        ) : (
                          <Circle className="mt-0.5 size-4 shrink-0 text-slate-300" />
                        )}
                        <span
                          className={cn(
                            "text-sm",
                            checked ? "text-slate-400 line-through" : "text-slate-700",
                          )}
                        >
                          {task.label}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>

              <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-sm text-emerald-900">
                <span className="font-semibold">Milepæl:</span> {week.milestone}
              </p>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
