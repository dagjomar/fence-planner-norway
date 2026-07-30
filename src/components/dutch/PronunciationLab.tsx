import { useCallback, useEffect, useRef, useState } from "react";
import { Mic, Play, Square } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { SoundDrill } from "@/lib/dutch/types";
import type { VoiceStatus } from "@/lib/dutch/speech";
import { SpeakButton, VoiceNotice } from "./shared";

const PRIORITY_STYLES: Record<SoundDrill["priority"], string> = {
  høy: "bg-rose-100 text-rose-800",
  middels: "bg-amber-100 text-amber-800",
  lav: "bg-slate-100 text-slate-600",
};

export function PronunciationLab({
  sounds,
  note,
  speak,
  voiceStatus,
  initialSoundId,
}: {
  sounds: SoundDrill[];
  note: string;
  speak: (text: string) => void;
  voiceStatus: VoiceStatus;
  initialSoundId?: string;
}) {
  const [selectedId, setSelectedId] = useState(initialSoundId ?? sounds[0]?.id);
  const sound = sounds.find((entry) => entry.id === selectedId) ?? sounds[0];

  if (!sound) return null;

  return (
    <div className="space-y-4">
      <VoiceNotice status={voiceStatus} />

      <div className="flex flex-wrap gap-2">
        {sounds.map((entry) => (
          <button
            key={entry.id}
            type="button"
            onClick={() => setSelectedId(entry.id)}
            className={cn(
              "rounded-lg border px-3 py-2 text-left text-sm transition-colors",
              entry.id === sound.id
                ? "border-slate-900 bg-slate-900 text-white"
                : "border-slate-200 bg-white hover:bg-slate-50",
            )}
          >
            <span className="font-medium">{entry.label}</span>
            <span
              className={cn(
                "ml-2 rounded px-1.5 py-0.5 text-[10px] font-medium",
                entry.id === sound.id ? "bg-white/15 text-white" : PRIORITY_STYLES[entry.priority],
              )}
            >
              {entry.priority}
            </span>
          </button>
        ))}
      </div>

      <p className="text-sm text-slate-500">{note}</p>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center gap-2">
              <CardTitle>{sound.label}</CardTitle>
              <Badge variant="secondary" className={PRIORITY_STYLES[sound.priority]}>
                Prioritet {sound.priority}
              </Badge>
              <Badge variant="outline">Uke {sound.unit}</Badge>
            </div>
            <CardDescription>Skrivemåter: {sound.spellings.join(", ")}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm leading-relaxed text-slate-700">{sound.description}</p>

            <div className="rounded-lg border border-sky-200 bg-sky-50 px-4 py-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-sky-900">
                For deg som har norsk
              </p>
              <p className="mt-1 text-sm text-sky-900">{sound.norwegianTip}</p>
            </div>

            <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-rose-900">
                Typisk feil
              </p>
              <p className="mt-1 text-sm text-rose-900">{sound.commonError}</p>
            </div>

            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                Drill ordene høyt
              </p>
              <div className="flex flex-wrap gap-2">
                {sound.words.map((word) => (
                  <button
                    key={word}
                    type="button"
                    onClick={() => speak(word)}
                    disabled={voiceStatus !== "ready"}
                    className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-800 transition-colors hover:bg-slate-50 disabled:opacity-50"
                  >
                    {word}
                  </button>
                ))}
              </div>
            </div>

            {sound.minimalPairs.length > 0 ? (
              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Minimale par
                </p>
                <ul className="space-y-1.5">
                  {sound.minimalPairs.map((pair) => (
                    <li
                      key={`${pair.a}-${pair.b}`}
                      className="flex flex-wrap items-center gap-2 text-sm"
                    >
                      <span className="font-medium text-slate-900">{pair.a}</span>
                      <SpeakButton text={pair.a} onSpeak={speak} status={voiceStatus} />
                      <span className="text-slate-400">mot</span>
                      <span className="font-medium text-slate-900">{pair.b}</span>
                      {pair.note ? (
                        <span className="text-xs text-slate-500">– {pair.note}</span>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            <div className="rounded-lg bg-slate-900 px-4 py-3 text-white">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                Tungekrøll
              </p>
              <p className="mt-1 flex items-center gap-2 text-lg font-medium">
                {sound.tongueTwister.nl}
                <SpeakButton text={sound.tongueTwister.nl} onSpeak={speak} status={voiceStatus} />
              </p>
              <p className="text-sm text-slate-400">{sound.tongueTwister.no}</p>
              {sound.tongueTwister.note ? (
                <p className="mt-1 text-xs text-slate-500">{sound.tongueTwister.note}</p>
              ) : null}
            </div>
          </CardContent>
        </Card>

        <SelfCompare reference={sound.tongueTwister.nl} speak={speak} voiceStatus={voiceStatus} />
      </div>
    </div>
  );
}

/**
 * Opptak og egen sammenligning.
 *
 * Vi gir bevisst ingen automatisk uttalescore. Talegjenkjenning normaliserer
 * aggressivt og bommer også på morsmålsbrukere, så en «87 % riktig» ville vært
 * misvisende. Å høre seg selv rett etter referansen er ærligere og virker godt.
 */
function SelfCompare({
  reference,
  speak,
  voiceStatus,
}: {
  reference: string;
  speak: (text: string) => void;
  voiceStatus: VoiceStatus;
}) {
  const [recording, setRecording] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const urlRef = useRef<string | null>(null);

  useEffect(() => {
    return () => {
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
      recorderRef.current?.stream.getTracks().forEach((track) => track.stop());
    };
  }, []);

  const start = useCallback(async () => {
    setError(null);
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setError("Nettleseren støtter ikke lydopptak.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (event) => chunksRef.current.push(event.data);
      recorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType });
        if (urlRef.current) URL.revokeObjectURL(urlRef.current);
        urlRef.current = URL.createObjectURL(blob);
        setAudioUrl(urlRef.current);
      };
      recorder.start();
      recorderRef.current = recorder;
      setRecording(true);
    } catch {
      setError("Fikk ikke tilgang til mikrofonen.");
    }
  }, []);

  const stop = useCallback(() => {
    recorderRef.current?.stop();
    setRecording(false);
  }, []);

  return (
    <Card className="h-fit">
      <CardHeader className="pb-3">
        <CardTitle>Hør deg selv</CardTitle>
        <CardDescription>
          Spill av referansen, ta opp deg selv, og sammenlign. Ingen automatisk score – øret ditt er
          mer pålitelig enn en talegjenkjenner.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <Button
          variant="outline"
          className="w-full"
          onClick={() => speak(reference)}
          disabled={voiceStatus !== "ready"}
        >
          <Play /> Spill referansen
        </Button>

        {recording ? (
          <Button variant="destructive" className="w-full" onClick={stop}>
            <Square /> Stopp opptaket
          </Button>
        ) : (
          <Button variant="secondary" className="w-full" onClick={start}>
            <Mic /> Ta opp deg selv
          </Button>
        )}

        {audioUrl ? (
          <div className="space-y-1">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Ditt opptak
            </p>
            <audio controls src={audioUrl} className="w-full" />
          </div>
        ) : null}

        {error ? <p className="text-sm text-rose-600">{error}</p> : null}

        <p className="text-xs text-slate-500">
          Lytt etter én ting om gangen: først lyden, så lengden, så trykket. Å prøve å fikse alt
          samtidig fungerer sjelden.
        </p>
      </CardContent>
    </Card>
  );
}
