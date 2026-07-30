import { useEffect, useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { useStaticJson } from "@/hooks/useStaticJson";
import { useDutchProgress } from "@/hooks/useDutchProgress";
import { useDutchVoice } from "@/hooks/useDutchVoice";
import { DUTCH_DATA } from "@/lib/dutch/paths";
import { currentUnit, daysUntilDeparture } from "@/lib/dutch/progress";
import { formatCountdown } from "@/lib/dutch/format";
import type { Deck, Grammar, Plan, Pronunciation } from "@/lib/dutch/types";
import { Dashboard } from "@/components/dutch/Dashboard";
import { ReviewSession } from "@/components/dutch/ReviewSession";
import { PronunciationLab } from "@/components/dutch/PronunciationLab";
import { Phrasebook } from "@/components/dutch/Phrasebook";
import { PlanView } from "@/components/dutch/PlanView";
import { GrammarView } from "@/components/dutch/GrammarView";
import { SettingsPanel } from "@/components/dutch/SettingsPanel";
import { TABS, readTabFromHash, type TabValue } from "@/lib/dutch/tabs";

export default function App() {
  const deck = useStaticJson<Deck>(DUTCH_DATA.deck());
  const plan = useStaticJson<Plan>(DUTCH_DATA.plan());
  const pronunciation = useStaticJson<Pronunciation>(DUTCH_DATA.pronunciation());
  const grammar = useStaticJson<Grammar>(DUTCH_DATA.grammar());

  const progress = useDutchProgress();
  const voice = useDutchVoice(progress.state?.settings.speechRate ?? 0.9);
  // Fanen leses ut av URL-en allerede i initialverdien. Gjøres det i en effekt
  // i stedet, rekker effekten under å skrive standardfanen tilbake til URL-en
  // før lesingen har virket, og en delt lenke lander på feil fane.
  const [tab, setTab] = useState<TabValue>(readTabFromHash);

  useEffect(() => {
    history.replaceState(null, "", `#${tab}`);
  }, [tab]);

  // replaceState utløser ikke hashchange, så dette fanger bare endringer
  // utenfra: fram og tilbake i historikken, eller en håndredigert adresse.
  useEffect(() => {
    const onHashChange = () => setTab(readTabFromHash());
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  const error = deck.error || plan.error || pronunciation.error || grammar.error;
  if (error) {
    return (
      <Shell>
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900">
          Kunne ikke laste læringsdata: {String(error)}
        </div>
      </Shell>
    );
  }

  const deckData = deck.data;
  const planData = plan.data;
  const soundData = pronunciation.data;
  const grammarData = grammar.data;
  const state = progress.state;

  if (!deckData || !planData || !soundData || !grammarData || !state) {
    return (
      <Shell>
        <p className="text-sm text-slate-500">Laster læringsdata …</p>
      </Shell>
    );
  }

  const unit = currentUnit(state.startDate, new Date(), planData.weeks.length);
  const week = planData.weeks.find((entry) => entry.unit === unit) ?? planData.weeks[0];
  const daysLeft = daysUntilDeparture(state.departureDate);

  return (
    <Shell
      badges={
        <>
          <Badge variant="secondary" className="bg-slate-900 text-white">
            {formatCountdown(daysLeft)} til Nederland
          </Badge>
          <Badge variant="outline">
            Uke {week.unit} – {week.title}
          </Badge>
        </>
      }
    >
      <Tabs value={tab} onValueChange={(value) => setTab(value as TabValue)}>
        <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1">
          {TABS.map((entry) => (
            <TabsTrigger key={entry.value} value={entry.value}>
              {entry.label}
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value="oversikt" className="mt-6">
          <Dashboard
            items={deckData.items}
            plan={planData}
            state={state}
            onStartSession={() => setTab("ov")}
          />
        </TabsContent>

        <TabsContent value="ov" className="mt-6">
          <ReviewSession
            items={deckData.items}
            plan={planData}
            state={state}
            onGrade={progress.gradeCard}
            speak={voice.speak}
            voiceStatus={voice.status}
          />
        </TabsContent>

        <TabsContent value="uttale" className="mt-6">
          <PronunciationLab
            sounds={soundData.sounds}
            note={soundData.note}
            speak={voice.speak}
            voiceStatus={voice.status}
            initialSoundId={week.sounds[0]}
          />
        </TabsContent>

        <TabsContent value="fraser" className="mt-6">
          <Phrasebook
            items={deckData.items}
            plan={planData}
            state={state}
            speak={voice.speak}
            voiceStatus={voice.status}
          />
        </TabsContent>

        <TabsContent value="plan" className="mt-6">
          <PlanView plan={planData} state={state} onToggleTask={progress.toggleTask} />
        </TabsContent>

        <TabsContent value="grammatikk" className="mt-6">
          <GrammarView
            patterns={grammarData.patterns}
            note={grammarData.note}
            speak={voice.speak}
            voiceStatus={voice.status}
          />
        </TabsContent>

        <TabsContent value="innstillinger" className="mt-6">
          <SettingsPanel
            state={state}
            onDepartureDate={progress.setDepartureDate}
            onSettings={progress.updateSettings}
            onReplace={progress.replaceState}
          />
        </TabsContent>
      </Tabs>
    </Shell>
  );
}

function Shell({ children, badges }: { children: React.ReactNode; badges?: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b bg-white">
        <div className="mx-auto max-w-6xl px-4 py-5 sm:px-6">
          <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
            Nederlandsk på 5 uker
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Sterk turist-nederlandsk før avreise – ikke A1 i bredde, men de situasjonene du faktisk
            havner i.
          </p>
          {badges ? <div className="mt-3 flex flex-wrap gap-2">{badges}</div> : null}
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">{children}</main>
    </div>
  );
}
