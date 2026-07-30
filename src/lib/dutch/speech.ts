/**
 * Nederlandsk tale via Web Speech API.
 *
 * `nl-NL` finnes i Chrome, Edge og Safari på tvers av plattformer, mens Firefox
 * på desktop historisk mangler nederlandsk stemme. Vi leter derfor eksplisitt
 * etter en nederlandsk stemme og rapporterer at den mangler, i stedet for å la
 * nettleseren lese nederlandsk med norsk stemme – det ville trent inn feil lyd.
 */

export type VoiceStatus = "loading" | "ready" | "unsupported" | "missing-voice";

export function isSpeechSupported(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

export function findDutchVoice(
  voices: SpeechSynthesisVoice[],
): SpeechSynthesisVoice | null {
  const dutch = voices.filter((voice) => voice.lang.toLowerCase().startsWith("nl"));
  if (dutch.length === 0) return null;
  // Foretrekk nl-NL framfor nl-BE, og lokale stemmer framfor nettverksstemmer
  // slik at avspilling er umiddelbar og fungerer uten nett.
  return (
    dutch.find((v) => v.lang.toLowerCase() === "nl-nl" && v.localService) ??
    dutch.find((v) => v.lang.toLowerCase() === "nl-nl") ??
    dutch.find((v) => v.localService) ??
    dutch[0]
  );
}

export interface SpeakOptions {
  rate?: number;
  voice?: SpeechSynthesisVoice | null;
  onEnd?: () => void;
}

export function speakDutch(text: string, options: SpeakOptions = {}): void {
  if (!isSpeechSupported()) return;
  const synth = window.speechSynthesis;
  synth.cancel();

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "nl-NL";
  utterance.rate = options.rate ?? 0.9;
  if (options.voice) utterance.voice = options.voice;
  if (options.onEnd) utterance.onend = options.onEnd;
  synth.speak(utterance);
}

export function stopSpeaking(): void {
  if (!isSpeechSupported()) return;
  window.speechSynthesis.cancel();
}
