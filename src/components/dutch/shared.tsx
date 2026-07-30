import { Volume2, VolumeX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { VoiceStatus } from "@/lib/dutch/speech";
import type { Bucket } from "@/lib/dutch/progress";

export function SpeakButton({
  text,
  onSpeak,
  status,
  size = "icon",
  label,
}: {
  text: string;
  onSpeak: (text: string) => void;
  status: VoiceStatus;
  size?: "icon" | "sm";
  label?: string;
}) {
  const disabled = status !== "ready";
  return (
    <Button
      type="button"
      variant="ghost"
      size={size}
      disabled={disabled}
      onClick={() => onSpeak(text)}
      aria-label={`Spill av «${text}»`}
      title={disabled ? "Nederlandsk stemme er ikke tilgjengelig" : "Spill av"}
      className="shrink-0 text-slate-500 hover:text-slate-900"
    >
      {disabled ? <VolumeX /> : <Volume2 />}
      {label ? <span>{label}</span> : null}
    </Button>
  );
}

export function VoiceNotice({ status }: { status: VoiceStatus }) {
  if (status === "ready" || status === "loading") return null;

  return (
    <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
      <p className="font-medium">
        {status === "unsupported"
          ? "Nettleseren støtter ikke talesyntese"
          : "Fant ingen nederlandsk stemme"}
      </p>
      <p className="mt-1 text-amber-800">
        Lyd er slått av. Vi leser ikke opp nederlandsk med en norsk stemme, siden det ville trent
        inn feil uttale. Chrome, Edge og Safari har nederlandsk innebygd – Firefox på desktop
        mangler det.
      </p>
    </div>
  );
}

const BUCKET_STYLES: Record<Bucket, { label: string; className: string }> = {
  nytt: { label: "Nytt", className: "bg-slate-100 text-slate-600" },
  laerer: { label: "Lærer", className: "bg-amber-100 text-amber-800" },
  kjenner: { label: "Kjenner", className: "bg-sky-100 text-sky-800" },
  sitter: { label: "Sitter", className: "bg-emerald-100 text-emerald-800" },
};

export function BucketBadge({ bucket }: { bucket: Bucket }) {
  const style = BUCKET_STYLES[bucket];
  return (
    <Badge variant="secondary" className={cn("shrink-0 font-medium", style.className)}>
      {style.label}
    </Badge>
  );
}

export function BucketBar({
  counts,
}: {
  counts: { nytt: number; laerer: number; kjenner: number; sitter: number; total: number };
}) {
  const segments: { bucket: Bucket; value: number; className: string }[] = [
    { bucket: "sitter", value: counts.sitter, className: "bg-emerald-500" },
    { bucket: "kjenner", value: counts.kjenner, className: "bg-sky-500" },
    { bucket: "laerer", value: counts.laerer, className: "bg-amber-400" },
    { bucket: "nytt", value: counts.nytt, className: "bg-slate-200" },
  ];
  const total = Math.max(1, counts.total);

  return (
    <div>
      <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
        {segments.map((segment) => (
          <div
            key={segment.bucket}
            className={segment.className}
            style={{ width: `${(segment.value / total) * 100}%` }}
          />
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
        {segments.map((segment) => (
          <span key={segment.bucket} className="inline-flex items-center gap-1.5">
            <span className={cn("size-2 rounded-full", segment.className)} />
            {BUCKET_STYLES[segment.bucket].label} {segment.value}
          </span>
        ))}
      </div>
    </div>
  );
}

export function StatCard({
  label,
  value,
  hint,
  tone = "default",
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: "default" | "positive" | "warning";
}) {
  return (
    <div
      className={cn(
        "rounded-xl border bg-card p-4 shadow-sm",
        tone === "positive" && "border-emerald-200 bg-emerald-50/60",
        tone === "warning" && "border-amber-200 bg-amber-50/60",
      )}
    >
      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">{value}</p>
      {hint ? <p className="mt-1 text-xs text-slate-500">{hint}</p> : null}
    </div>
  );
}
