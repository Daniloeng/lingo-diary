"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/Icon";
import { usePrefs } from "@/components/PrefsProvider";
import { api, errorText } from "@/lib/client/api";
import { canSpeak, speak, stopSpeaking, useBrowserCheck, useDictation } from "@/lib/client/speech";
import type { ConversationMessage } from "@/lib/types";

type Busy = "starting" | "thinking" | "finishing" | null;

export function ConversationChat() {
  const router = useRouter();
  const { t } = usePrefs();
  const ttsSupported = useBrowserCheck(canSpeak);
  const [topic, setTopic] = useState<string | null>(null);
  const [custom, setCustom] = useState("");
  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState<Busy>(null);
  const [error, setError] = useState<string | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const mic = useDictation((text) => setDraft((prev) => (prev ? `${prev} ${text}` : text)));

  useEffect(() => () => stopSpeaking(), []);
  useEffect(() => {
    end.current?.scrollIntoView?.({ block: "end", behavior: "smooth" });
  }, [messages.length]);

  async function ask(nextTopic: string, history: ConversationMessage[], state: Busy) {
    setBusy(state);
    setError(null);
    try {
      const { reply } = await api<{ reply: string }>("/api/conversation/reply", { body: { topic: nextTopic, messages: history } });
      setMessages([...history, { role: "assistant", content: reply }]);
      return true;
    } catch (e) {
      setError(errorText(t, e));
      return false;
    } finally {
      setBusy(null);
    }
  }

  async function start(chosen: string) {
    const clean = chosen.trim();
    if (!clean) return;
    if (await ask(clean, [], "starting")) setTopic(clean);
  }

  async function send(event: React.FormEvent) {
    event.preventDefault();
    const text = draft.trim();
    if (!text || !topic) return;
    mic.stop();
    const history = [...messages, { role: "user" as const, content: text }];
    setMessages(history);
    setDraft("");
    if (!(await ask(topic, history, "thinking"))) {
      // Put the text back so the person can try again.
      setMessages(messages);
      setDraft(text);
    }
  }

  async function finish() {
    if (!messages.some((m) => m.role === "user")) {
      setError(t.chatNeedsMessage);
      return;
    }
    mic.stop();
    stopSpeaking();
    setBusy("finishing");
    setError(null);
    try {
      const { id } = await api<{ id: string }>("/api/conversation/finish", { body: { topic, messages } });
      router.push(`/conversa/${id}`);
    } catch (e) {
      setError(errorText(t, e));
      setBusy(null);
    }
  }

  if (!topic) {
    return (
      <section className="card stack" aria-label={t.chooseTopic}>
        <h2 className="section-title" style={{ margin: 0 }}>
          {t.chooseTopic}
        </h2>
        <div className="bar">
          {t.topics.map((name) => (
            <button key={name} type="button" className="pill-btn" onClick={() => start(name)} disabled={!!busy}>
              {name}
            </button>
          ))}
        </div>
        <form
          className="bar"
          onSubmit={(e) => {
            e.preventDefault();
            start(custom);
          }}
        >
          <label className="field" style={{ flex: "1 1 200px" }}>
            {t.customTopic}
            <input value={custom} onChange={(e) => setCustom(e.target.value)} maxLength={80} />
          </label>
          <button type="submit" className="btn btn-primary" disabled={!!busy || !custom.trim()} style={{ alignSelf: "flex-end" }}>
            {busy === "starting" ? t.starting : t.start}
          </button>
        </form>
        {error && <p className="notice error">{error}</p>}
      </section>
    );
  }

  return (
    <section className="card stack" aria-label={topic}>
      <div className="bar" style={{ justifyContent: "space-between" }}>
        <strong>{topic}</strong>
        <button type="button" className="link-btn" onClick={finish} disabled={!!busy}>
          {busy === "finishing" ? t.finishing : t.finish}
        </button>
      </div>

      <ol className="chat" aria-live="polite">
        {messages.map((m, i) => (
          <li key={i} className={m.role === "user" ? "bubble me" : "bubble ai"}>
            <span className="sr-only">{m.role === "user" ? t.youSaid : t.partner}: </span>
            <span lang="en">{m.content}</span>
            {m.role === "assistant" && ttsSupported && (
              <button type="button" className="icon-btn ghost small-icon" onClick={() => speak(m.content)} aria-label={`${t.listenWord}: ${m.content}`}>
                <Icon name="volume" size={16} />
              </button>
            )}
          </li>
        ))}
        {busy === "thinking" && <li className="bubble ai muted">{t.thinking}</li>}
      </ol>
      <div ref={end} />

      <form className="bar" onSubmit={send}>
        <label className="sr-only" htmlFor="chat-input">
          {t.chatPlaceholder}
        </label>
        <input
          id="chat-input"
          className="chat-input"
          lang="en"
          value={draft}
          maxLength={1000}
          placeholder={t.chatPlaceholder}
          onChange={(e) => setDraft(e.target.value)}
          disabled={busy === "finishing"}
        />
        {mic.supported && (
          <button
            type="button"
            className={mic.listening ? "icon-btn recording" : "icon-btn"}
            onClick={mic.listening ? mic.stop : mic.start}
            aria-pressed={mic.listening}
            aria-label={mic.listening ? t.diaryMicStop : t.diaryMicStart}
          >
            <Icon name={mic.listening ? "stop" : "mic"} size={18} />
          </button>
        )}
        <button type="submit" className="btn btn-primary" disabled={!!busy || !draft.trim()}>
          {t.send}
        </button>
      </form>
      {mic.error && <p className="notice error">{t.diaryMicError}</p>}
      {error && <p className="notice error">{error}</p>}
    </section>
  );
}
