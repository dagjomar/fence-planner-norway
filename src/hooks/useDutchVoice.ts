import { useCallback, useEffect, useState } from "react";
import {
  findDutchVoice,
  isSpeechSupported,
  speakDutch,
  stopSpeaking,
  type VoiceStatus,
} from "@/lib/dutch/speech";

/** Hvor lenge vi venter på at nettleseren skal fylle stemmelisten. */
const VOICE_LOAD_TIMEOUT_MS = 2000;

export function useDutchVoice(rate = 0.9) {
  const [status, setStatus] = useState<VoiceStatus>("loading");
  const [voice, setVoice] = useState<SpeechSynthesisVoice | null>(null);

  useEffect(() => {
    if (!isSpeechSupported()) {
      setStatus("unsupported");
      return;
    }

    const synth = window.speechSynthesis;

    const load = () => {
      const voices = synth.getVoices();
      // Chrome fyller listen asynkront og returnerer tom liste først. En tom
      // liste betyr «ikke lastet ennå», ikke «ingen nederlandsk stemme».
      if (voices.length === 0) return;
      const dutch = findDutchVoice(voices);
      setVoice(dutch);
      setStatus(dutch ? "ready" : "missing-voice");
    };

    load();
    synth.addEventListener("voiceschanged", load);
    const timeout = window.setTimeout(() => {
      if (synth.getVoices().length === 0) setStatus("missing-voice");
    }, VOICE_LOAD_TIMEOUT_MS);

    return () => {
      synth.removeEventListener("voiceschanged", load);
      window.clearTimeout(timeout);
      stopSpeaking();
    };
  }, []);

  const speak = useCallback(
    (text: string) => {
      if (status !== "ready") return;
      speakDutch(text, { rate, voice });
    },
    [status, rate, voice],
  );

  return { status, voice, speak, stop: stopSpeaking };
}
