"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icon } from "@/components/Icon";
import { usePrefs } from "@/components/PrefsProvider";
import { api, errorText } from "@/lib/client/api";
import type { Level } from "@/lib/prefs";
import type { ReadingKind } from "@/lib/types";

export function GenerateReading({ level }: { level: Level }) {
  const router = useRouter();
  const { t } = usePrefs();
  const [kind, setKind] = useState<ReadingKind>("text");
  const [topic, setTopic] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const { id } = await api<{ id: string }>("/api/readings/generate", { body: { level, kind, topic } });
      router.push(`/leituras/${id}`);
    } catch (e) {
      setError(errorText(t, e));
      setBusy(false);
    }
  }

  return (
    <form className="card stack" onSubmit={onSubmit} aria-label={t.generateTitle}>
      <div>
        <h2 className="section-title" style={{ margin: 0 }}>
          {t.generateTitle} · {level}
        </h2>
        <p className="small muted">{t.generateSub}</p>
      </div>
      <label className="field">
        {t.kindField}
        <select value={kind} onChange={(e) => setKind(e.target.value as ReadingKind)}>
          <option value="text">{t.kindText}</option>
          <option value="article">{t.kindArticle}</option>
          <option value="book">{t.kindBook}</option>
        </select>
      </label>
      <label className="field">
        {t.topicLabel}
        <input value={topic} onChange={(e) => setTopic(e.target.value)} placeholder={t.topicPlaceholder} maxLength={80} />
      </label>
      <button type="submit" className="btn btn-primary" disabled={busy}>
        <Icon name="sparkle" size={18} />
        {busy ? t.generating : t.generate}
      </button>
      {error && <p className="notice error">{error}</p>}
    </form>
  );
}
