import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, RotateCcw, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { buildQueue, createCardState, review, type Grade } from "@/lib/dutch/scheduler";
import { currentUnit, newCardAllowance, type ProgressState } from "@/lib/dutch/progress";
import { formatUntil, plural } from "@/lib/dutch/format";
import type { DeckItem, Plan } from "@/lib/dutch/types";
import type { VoiceStatus } from "@/lib/dutch/speech";
import { SpeakButton, VoiceNotice } from "./shared";

const GRADES: { grade: Grade; label: string; hint: string; className: string }[] = [
  {
    grade: "again",
    label: "Igjen",
    hint: "Bommet",
    className: "bg-rose-600 hover:bg-rose-700 text-white",
  },
  {
    grade: "hard",
    label: "Tungt",
    hint: "Husket, men tregt",
    className: "bg-amber-500 hover:bg-amber-600 text-white",
  },
  {
    grade: "good",
    label: "Greit",
    hint: "Husket",
    className: "bg-emerald-600 hover:bg-emerald-700 text-white",
  },
  {
    grade: "easy",
    label: "Lett",
    hint: "Uten å tenke",
    className: "bg-sky-600 hover:bg-sky-700 text-white",
  },
];

export function ReviewSession({
  items,
  plan,
  state,
  onGrade,
  speak,
  voiceStatus,
}: {
  items: DeckItem[];
  plan: Plan;
  state: ProgressState;
  onGrade: (id: string, grade: Grade, seconds: number) => void;
  speak: (text: string) => void;
  voiceStatus: VoiceStatus;
}) {
  const [queue, setQueue] = useState<string[] | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [done, setDone] = useState(0);
  const shownAt = useRef(Date.now());

  const byId = useMemo(() => new Map(items.map((item) => [item.id, item])), [items]);
  const unit = currentUnit(state.startDate, new Date(), plan.weeks.length);

  // Køen som ville blitt bygget akkurat nå. Den brukes til å vise hvor mye som
  // venter, og fryses inn i `queue` når økten starter, slik at rekkefølgen ikke
  // endrer seg mens brukeren graderer.
  const available = useMemo(() => {
    const order = items
      .filter((item) => state.cards[item.id] || item.unit <= unit)
      .map((item) => item.id);
    return buildQueue({
      order,
      states: state.cards,
      newAllowance: newCardAllowance(state),
      maxReviews: state.settings.maxReviews,
    });
  }, [items, unit, state]);

  const startSession = useCallback(() => {
    setQueue(available);
    setDone(0);
    setRevealed(false);
    shownAt.current = Date.now();
  }, [available]);

  const currentId = queue?.[0];
  const item = currentId ? byId.get(currentId) : undefined;
  const cardState = currentId ? (state.cards[currentId] ?? createCardState(currentId)) : undefined;

  // Nederlandsk står som spørsmål på receptive kort og som svar på produktive.
  const dutchVisible = item ? item.mode === "receptive" || revealed : false;

  useEffect(() => {
    if (item && dutchVisible) speak(item.nl);
    // Ny opplesing skal skje når et nytt kort vises eller svaret avdekkes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item?.id, dutchVisible]);

  const grade = useCallback(
    (value: Grade) => {
      if (!currentId) return;
      const seconds = (Date.now() - shownAt.current) / 1000;
      onGrade(currentId, value, seconds);
      setQueue((current) => {
        if (!current) return current;
        const [head, ...rest] = current;
        // Bommede kort legges bakerst i økten i stedet for å forsvinne til i
        // morgen. Det er hele poenget med læringsstegene.
        return value === "again" ? [...rest, head] : rest;
      });
      setDone((value_) => value_ + 1);
      setRevealed(false);
      shownAt.current = Date.now();
    },
    [currentId, onGrade],
  );

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (!queue || queue.length === 0) return;
      if (event.key === " " || event.key === "Enter") {
        event.preventDefault();
        if (!revealed) setRevealed(true);
        else grade("good");
        return;
      }
      if (!revealed) return;
      const index = Number(event.key);
      if (index >= 1 && index <= 4) grade(GRADES[index - 1].grade);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [queue, revealed, grade]);

  if (queue === null) {
    return (
      <StartScreen count={available.length} onStart={startSession} voiceStatus={voiceStatus} />
    );
  }

  if (!item) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-4 py-14 text-center">
          <div className="flex size-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
            <Check className="size-7" />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-slate-900">Økten er ferdig</h3>
            <p className="mt-1 text-sm text-slate-600">
              {done > 0
                ? `${plural(done, "kort", "kort")} gjennomgått. Si dagens fraser høyt én gang til før du lukker appen.`
                : "Ingenting forfaller akkurat nå. Kom tilbake senere i dag."}
            </p>
          </div>
          <Button variant="outline" onClick={() => setQueue(null)}>
            <RotateCcw /> Tilbake
          </Button>
        </CardContent>
      </Card>
    );
  }

  const total = done + queue.length;
  const prompt = item.mode === "productive" ? item.no : item.nl;
  const answer = item.mode === "productive" ? item.nl : item.no;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Progress value={(done / Math.max(1, total)) * 100} className="h-1.5" />
        <span className="shrink-0 text-xs tabular-nums text-slate-500">
          {done} / {total}
        </span>
      </div>

      <Card className="overflow-hidden">
        <CardContent className="space-y-6 p-6 sm:p-8">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary">{plan.scenarioLabels[item.scenario] ?? item.scenario}</Badge>
            <Badge variant="outline">Uke {item.unit}</Badge>
            {item.mode === "receptive" ? (
              <Badge variant="outline" className="border-sky-200 text-sky-700">
                Bare gjenkjenne
              </Badge>
            ) : null}
            {cardState && cardState.stage === "new" ? (
              <Badge className="bg-slate-900 text-white">
                <Sparkles className="mr-1 size-3" /> Nytt
              </Badge>
            ) : null}
          </div>

          <div className="min-h-[9rem] space-y-4">
            <div>
              <p className="text-xs uppercase tracking-wide text-slate-400">
                {item.mode === "productive" ? "Si dette på nederlandsk" : "Hva betyr dette?"}
              </p>
              <p className="mt-1 flex items-start gap-2 text-2xl font-semibold text-slate-900 sm:text-3xl">
                <span>{prompt}</span>
                {item.mode === "receptive" ? (
                  <SpeakButton text={item.nl} onSpeak={speak} status={voiceStatus} />
                ) : null}
              </p>
            </div>

            {revealed ? (
              <div className="space-y-3 border-t border-slate-100 pt-4">
                <p className="flex items-start gap-2 text-2xl font-semibold text-emerald-700 sm:text-3xl">
                  <span>{answer}</span>
                  {item.mode === "productive" ? (
                    <SpeakButton text={item.nl} onSpeak={speak} status={voiceStatus} />
                  ) : null}
                </p>
                {item.hint ? (
                  <p className="text-sm text-slate-600">
                    <span className="font-medium text-slate-800">Uttale:</span> {item.hint}
                  </p>
                ) : null}
                {item.note ? (
                  <p className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600">
                    {item.note}
                  </p>
                ) : null}
              </div>
            ) : (
              <p className="text-sm text-slate-400">Si svaret høyt før du snur kortet.</p>
            )}
          </div>

          {revealed ? (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {GRADES.map((option, index) => (
                <button
                  key={option.grade}
                  type="button"
                  onClick={() => grade(option.grade)}
                  className={`flex flex-col items-center rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${option.className}`}
                >
                  <span>{option.label}</span>
                  <span className="text-xs font-normal opacity-80">
                    {cardState
                      ? formatUntil(
                          review(cardState, option.grade, {
                            departureDate: state.departureDate,
                          }).due,
                        )
                      : option.hint}
                  </span>
                  <span className="mt-0.5 text-[10px] opacity-60">{index + 1}</span>
                </button>
              ))}
            </div>
          ) : (
            <Button className="w-full" size="lg" onClick={() => setRevealed(true)}>
              Vis svaret
              <span className="ml-1 text-xs opacity-70">mellomrom</span>
            </Button>
          )}
        </CardContent>
      </Card>

      <p className="text-center text-xs text-slate-400">
        Mellomrom viser svaret og gir «Greit». Tastene 1–4 graderer.
      </p>
    </div>
  );
}

function StartScreen({
  count,
  onStart,
  voiceStatus,
}: {
  count: number;
  onStart: () => void;
  voiceStatus: VoiceStatus;
}) {
  return (
    <div className="space-y-4">
      <VoiceNotice status={voiceStatus} />
      <Card>
        <CardContent className="flex flex-col items-center gap-5 py-14 text-center">
          <div>
            <p className="text-5xl font-semibold tabular-nums text-slate-900">{count}</p>
            <p className="mt-1 text-sm text-slate-600">
              {count === 0
                ? "Ingenting forfaller akkurat nå"
                : `${count === 1 ? "kort venter" : "kort venter"} på deg`}
            </p>
          </div>
          <Button size="lg" onClick={onStart} disabled={count === 0}>
            Start økten
          </Button>
          <p className="max-w-sm text-xs text-slate-500">
            Si alltid svaret høyt før du snur kortet. Det er talen du skal bruke i Nederland, og
            stille lesing bygger den ikke.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
