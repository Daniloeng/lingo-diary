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

/** Reads English text aloud. Calls `onEnd` when it finishes or is cancelled. */
export function speak(text: string, { rate = 0.95, onEnd }: { rate?: number; onEnd?: () => void } = {}) {
  if (!canSpeak()) return false;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "en-US";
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
