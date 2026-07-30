import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { GrammarPattern } from "@/lib/dutch/types";
import type { VoiceStatus } from "@/lib/dutch/speech";
import { SpeakButton } from "./shared";

export function GrammarView({
  patterns,
  note,
  speak,
  voiceStatus,
}: {
  patterns: GrammarPattern[];
  note: string;
  speak: (text: string) => void;
  voiceStatus: VoiceStatus;
}) {
  return (
    <div className="space-y-4">
      <p className="rounded-lg border bg-slate-50 px-4 py-3 text-sm text-slate-600">{note}</p>

      {patterns.map((pattern) => (
        <Card key={pattern.id}>
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center gap-2">
              <CardTitle>
                {pattern.id}. {pattern.title}
              </CardTitle>
              <Badge variant="outline">Uke {pattern.unit}</Badge>
            </div>
            <CardDescription>{pattern.rule}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="rounded-lg border border-sky-200 bg-sky-50 px-4 py-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-sky-900">
                Broen fra norsk
              </p>
              <p className="mt-1 text-sm text-sky-900">{pattern.norwegianBridge}</p>
            </div>

            <ul className="space-y-1.5">
              {pattern.examples.map((example) => (
                <li key={example.nl} className="flex items-start gap-2">
                  <SpeakButton text={example.nl} onSpeak={speak} status={voiceStatus} />
                  <div className="min-w-0">
                    <p className="font-medium text-slate-900">{example.nl}</p>
                    <p className="text-sm text-slate-600">{example.no}</p>
                  </div>
                </li>
              ))}
            </ul>

            {pattern.pitfall ? (
              <p className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900">
                <span className="font-semibold">Fella:</span> {pattern.pitfall}
              </p>
            ) : null}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
