import { vi } from "vitest";

/** Fake fetch that answers by "METHOD /path". */
export function mockFetch(routes: Record<string, (body: unknown) => { status?: number; json?: unknown }>) {
  const fn = vi.fn(async (url: string, init: RequestInit = {}) => {
    const key = `${init.method ?? "GET"} ${url}`;
    const route = routes[key];
    if (!route) throw new Error(`Unexpected fetch ${key}`);
    const { status = 200, json } = route(init.body ? JSON.parse(String(init.body)) : undefined);
    return new Response(status === 204 ? null : JSON.stringify(json ?? {}), { status });
  });
  vi.stubGlobal("fetch", fn);
  return fn;
}

/** Fake Web Speech API: recognition and synthesis. */
export function installSpeech() {
  const recognitions: FakeRecognition[] = [];
  class FakeRecognition {
    lang = "";
    continuous = false;
    interimResults = true;
    onresult: ((e: unknown) => void) | null = null;
    onerror: ((e: { error: string }) => void) | null = null;
    onend: (() => void) | null = null;
    start = vi.fn();
    stop = vi.fn(() => this.onend?.());
    constructor() {
      recognitions.push(this);
    }
    say(text: string, isFinal = true) {
      this.onresult?.({ resultIndex: 0, results: [{ isFinal, 0: { transcript: text } }] });
    }
  }
  const spoken: { text: string; lang: string; rate: number; voice: unknown; onend: (() => void) | null }[] = [];
  class FakeUtterance {
    lang = "";
    voice: unknown = null;
    rate = 1;
    onend: (() => void) | null = null;
    onerror: (() => void) | null = null;
    constructor(public text: string) {}
  }
  const voices: { name: string; lang: string; localService: boolean }[] = [];
  const listeners = new Set<() => void>();
  const synthesis = {
    speak: vi.fn((u: FakeUtterance) => spoken.push(u)),
    cancel: vi.fn(),
    getVoices: vi.fn(() => voices),
    addEventListener: vi.fn((_: string, fn: () => void) => listeners.add(fn)),
    removeEventListener: vi.fn((_: string, fn: () => void) => listeners.delete(fn)),
  };
  /** Simulates the browser loading its voices late. */
  const setVoices = (list: { name: string; lang: string }[]) => {
    voices.splice(0, voices.length, ...list.map((v) => ({ localService: true, ...v })));
    listeners.forEach((fn) => fn());
  };
  vi.stubGlobal("webkitSpeechRecognition", FakeRecognition);
  vi.stubGlobal("SpeechSynthesisUtterance", FakeUtterance);
  vi.stubGlobal("speechSynthesis", synthesis);
  return { recognitions, spoken, synthesis, setVoices };
}
