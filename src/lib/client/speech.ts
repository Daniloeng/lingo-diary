"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

/* The Web Speech API is not in TypeScript's DOM types yet. */
type RecognitionResult = { isFinal: boolean; 0: { transcript: string } };
type RecognitionEvent = { resultIndex: number; results: ArrayLike<RecognitionResult> };
export type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: RecognitionEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
};
type RecognitionCtor = new () => Recognition;

export function getRecognitionCtor(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

const noop = () => () => {};

/** True in the browser when `check` passes. False on the server, so hydration matches. */
export function useBrowserCheck(check: () => boolean) {
  return useSyncExternalStore(noop, check, () => false);
}

export const canSpeak = () => typeof window !== "undefined" && "speechSynthesis" in window;

export const VOICE_KEY = "ld-voice";

type Voice = Pick<SpeechSynthesisVoice, "name" | "lang" | "localService">;

/* Novelty and very old voices (mostly macOS) that sound robotic or hoarse. */
const POOR_VOICES =
  /\b(albert|bad news|bahh|bells|boing|bubbles|cellos|deranged|fred|good news|hysterical|jester|junior|kathy|organ|pipe organ|princess|ralph|superstar|trinoids|whisper|wobble|zarvox|eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley)\b/i;
const GOOD_VOICES = /natural|neural|premium|enhanced|online|wavenet|studio/i;

export const isEnglishVoice = (voice: Voice) => /^en([-_]|$)/i.test(voice.lang);

/** Higher is better: natural or neural voices first, novelty voices last. */
export function voiceScore(voice: Voice) {
  let score = 0;
  if (GOOD_VOICES.test(voice.name)) score += 50;
  if (/google/i.test(voice.name)) score += 30;
  if (/samantha|ava|allison|susan|zoe|evan|nathan|serena|daniel|karen|moira|aria|jenny|guy/i.test(voice.name)) score += 20;
  if (/^en[-_]us/i.test(voice.lang)) score += 10;
  else if (/^en[-_]gb/i.test(voice.lang)) score += 5;
  if (POOR_VOICES.test(voice.name)) score -= 100;
  return score;
}

/** English voices, best first. */
export function rankVoices<V extends Voice>(voices: readonly V[]) {
  return voices.filter(isEnglishVoice).sort((a, b) => voiceScore(b) - voiceScore(a) || a.name.localeCompare(b.name));
}

/** The saved voice if it still exists, otherwise the best English voice. */
export function pickVoice<V extends Voice>(voices: readonly V[], saved: string | null) {
  const english = rankVoices(voices);
  return english.find((v) => v.name === saved) ?? english[0] ?? null;
}

export function getSavedVoice() {
  try {
    return window.localStorage.getItem(VOICE_KEY);
  } catch {
    return null;
  }
}

export function saveVoice(name: string | null) {
  try {
    if (name) window.localStorage.setItem(VOICE_KEY, name);
    else window.localStorage.removeItem(VOICE_KEY);
  } catch {
    // Private mode: the choice just isn't remembered.
  }
}

/*
 * Chrome returns no voices until it has loaded them, and fires "voiceschanged"
 * when they arrive. Without this, the first "Listen" on a page used the
 * browser's default voice instead of the chosen one.
 */
let knownVoices: SpeechSynthesisVoice[] = [];
let warmedUp = false;

/** Asks the browser to load its voices and remembers them. Safe to call often. */
export function warmUpVoices() {
  if (!canSpeak()) return [];
  const synth = window.speechSynthesis;
  const read = () => {
    knownVoices = [...(synth.getVoices?.() ?? [])];
  };
  read();
  if (!warmedUp) {
    warmedUp = true;
    synth.addEventListener?.("voiceschanged", read);
  }
  return knownVoices;
}

/** The browser's voices; they load late in Chrome, so this listens for changes. */
export function useVoices() {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  useEffect(() => {
    if (!canSpeak()) return;
    const synth = window.speechSynthesis;
    const load = () => setVoices([...(synth.getVoices?.() ?? [])]);
    load();
    synth.addEventListener?.("voiceschanged", load);
    return () => synth.removeEventListener?.("voiceschanged", load);
  }, []);
  return voices;
}

/** Reads English text aloud. Calls `onEnd` when it finishes or is cancelled. */
export function speak(
  text: string,
  { rate = 0.95, onEnd, voice }: { rate?: number; onEnd?: () => void; voice?: string | null } = {},
) {
  if (!canSpeak()) return false;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  const chosen = pickVoice(warmUpVoices(), voice === undefined ? getSavedVoice() : voice);
  if (chosen) utterance.voice = chosen;
  utterance.lang = chosen?.lang ?? "en-US";
  utterance.rate = rate;
  if (onEnd) {
    utterance.onend = onEnd;
    utterance.onerror = onEnd;
  }
  window.speechSynthesis.speak(utterance);
  return true;
}

export function stopSpeaking() {
  if (canSpeak()) window.speechSynthesis.cancel();
}

/** Speech to text in English. Each finished phrase is passed to `onText`. */
export function useDictation(onText: (text: string) => void) {
  const supported = useBrowserCheck(() => getRecognitionCtor() !== null);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState(false);
  const recognition = useRef<Recognition | null>(null);
  const onTextRef = useRef(onText);
  useEffect(() => {
    onTextRef.current = onText;
  });
  useEffect(() => () => recognition.current?.stop(), []);

  const start = useCallback(() => {
    const Ctor = getRecognitionCtor();
    if (!Ctor) return;
    const r = new Ctor();
    r.lang = "en-US";
    r.continuous = true;
    r.interimResults = false;
    r.onresult = (event) => {
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        if (result.isFinal) onTextRef.current(result[0].transcript.trim());
      }
    };
    r.onerror = (event) => {
      if (event.error !== "no-speech" && event.error !== "aborted") setError(true);
    };
    r.onend = () => setListening(false);
    recognition.current = r;
    setError(false);
    try {
      r.start();
      setListening(true);
    } catch {
      setError(true);
    }
  }, []);

  const stop = useCallback(() => {
    recognition.current?.stop();
    setListening(false);
  }, []);

  return { supported, listening, error, start, stop };
}

const pad = (n: number) => String(n).padStart(2, "0");

/** YYYY-MM-DD in the device's own time zone. */
export function localIsoDate(date = new Date()) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Today's date on the device, or null during the server render. */
export function useToday() {
  return useSyncExternalStore(noop, () => localIsoDate(), () => null);
}
