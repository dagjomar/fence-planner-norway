import { useRef, useState } from "react";
import { Download, RotateCcw, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import {
  createProgressState,
  isoDate,
  type ProgressState,
  type Settings,
} from "@/lib/dutch/progress";
import { exportProgress, importProgress } from "@/lib/dutch/storage";
import { formatCountdown } from "@/lib/dutch/format";
import { daysBetween } from "@/lib/dutch/scheduler";

export function SettingsPanel({
  state,
  onDepartureDate,
  onSettings,
  onReplace,
}: {
  state: ProgressState;
  onDepartureDate: (value: string) => void;
  onSettings: (patch: Partial<Settings>) => void;
  onReplace: (next: ProgressState) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const daysLeft = daysBetween(new Date(), state.departureDate);

  function download() {
    const blob = new Blob([exportProgress(state)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `nederlandsk-fremgang-${isoDate()}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  function handleFile(file: File) {
    file.text().then((text) => {
      const result = importProgress(text);
      if (!result.ok) {
        setMessage({ tone: "error", text: result.error });
        return;
      }
      onReplace(result.state);
      setMessage({ tone: "ok", text: "Fremgangen er importert." });
    });
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader className="pb-3">
          <CardTitle>Reisen</CardTitle>
          <CardDescription>
            Avreisedatoen styrer planleggeren. Intervaller kappes slik at ingen repetisjon havner
            etter at du har reist.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="departure">Avreisedato</Label>
            <Input
              id="departure"
              type="date"
              value={state.departureDate}
              onChange={(event) => onDepartureDate(event.target.value)}
            />
            <p className="text-xs text-slate-500">
              {daysLeft >= 0
                ? `${formatCountdown(daysLeft)} igjen. Startet ${state.startDate}.`
                : `Reisen startet. Planleggeren har gått tilbake til vanlige, lange intervaller.`}
            </p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle>Øvingsmengde</CardTitle>
          <CardDescription>
            Flere nye kort per dag er ikke bedre. Repetisjonsbunken vokser med kvadratet av det du
            slipper inn.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <SliderRow
            label="Nye kort per dag"
            value={state.settings.newPerDay}
            min={4}
            max={30}
            step={1}
            suffix="kort"
            onChange={(value) => onSettings({ newPerDay: value })}
          />
          <SliderRow
            label="Maks repetisjoner per økt"
            value={state.settings.maxReviews}
            min={20}
            max={300}
            step={10}
            suffix="kort"
            onChange={(value) => onSettings({ maxReviews: value })}
          />
          <SliderRow
            label="Talehastighet"
            value={state.settings.speechRate}
            min={0.5}
            max={1.2}
            step={0.05}
            suffix="x"
            onChange={(value) => onSettings({ speechRate: value })}
          />
        </CardContent>
      </Card>

      <Card className="lg:col-span-2">
        <CardHeader className="pb-3">
          <CardTitle>Sikkerhetskopi</CardTitle>
          <CardDescription>
            Fremgangen ligger i nettleseren på denne enheten. Eksporter før du bytter enhet eller
            tømmer nettleserdata. Den eksporterte filen kan også gis til AI-tutoren, så den vet hva
            du kan.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={download}>
              <Download /> Eksporter fremgang
            </Button>
            <Button variant="outline" onClick={() => fileRef.current?.click()}>
              <Upload /> Importer fremgang
            </Button>
            {confirmReset ? (
              <>
                <Button
                  variant="destructive"
                  onClick={() => {
                    onReplace(createProgressState(state.departureDate));
                    setConfirmReset(false);
                    setMessage({ tone: "ok", text: "All fremgang er nullstilt." });
                  }}
                >
                  Ja, slett alt
                </Button>
                <Button variant="ghost" onClick={() => setConfirmReset(false)}>
                  Avbryt
                </Button>
              </>
            ) : (
              <Button variant="ghost" onClick={() => setConfirmReset(true)}>
                <RotateCcw /> Nullstill fremgang
              </Button>
            )}
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) handleFile(file);
                event.target.value = "";
              }}
            />
          </div>

          {message ? (
            <p
              className={
                message.tone === "ok" ? "text-sm text-emerald-700" : "text-sm text-rose-600"
              }
            >
              {message.text}
            </p>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}

function SliderRow({
  label,
  value,
  min,
  max,
  step,
  suffix,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  suffix: string;
  onChange: (value: number) => void;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between">
        <Label>{label}</Label>
        <span className="text-sm tabular-nums text-slate-600">
          {value} {suffix}
        </span>
      </div>
      <Slider
        value={[value]}
        min={min}
        max={max}
        step={step}
        onValueChange={([next]) => onChange(next)}
      />
    </div>
  );
}
