import Link from "next/link";
import { notFound } from "next/navigation";
import { SaveWordButton } from "@/components/SaveWordButton";
import { formatDay } from "@/lib/dates";
import { getDevicePrefs } from "@/lib/i18n/server";
import { getSession } from "@/lib/profile";
import { createClient } from "@/lib/supabase/server";
import type { Conversation } from "@/lib/types";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function ConversationSummaryPage({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, { t, locale }] = await Promise.all([params, getDevicePrefs(), getSession()]);
  if (!UUID.test(id)) notFound();
  const supabase = await createClient();
  const { data } = await supabase
    .from("conversations")
    .select("id, topic, level, messages, summary, created_at")
    .eq("id", id)
    .maybeSingle();
  if (!data) notFound();
  const c = data as Conversation;
  const summary = c.summary;

  return (
    <>
      <section className="card stack" aria-label={t.summaryTitle}>
        <div>
          <h2 style={{ margin: 0 }}>{c.topic}</h2>
          <div className="small muted">
            {formatDay(c.created_at.slice(0, 10), locale)}
            {c.level ? ` · ${c.level}` : ""}
          </div>
        </div>
        {summary?.summary && <p>{summary.summary}</p>}
        <div>
          <div className="stat-label">{t.diaryCorrections}</div>
          {!summary?.corrections.length ? (
            <p className="small" style={{ color: "var(--ok)" }}>
              {t.diaryNoCorrections}
            </p>
          ) : (
            <ul className="corrections">
              {summary.corrections.map((x, i) => (
                <li key={i}>
                  <div lang="en">
                    <del>{x.original}</del> → <ins>{x.fixed}</ins>
                  </div>
                  {x.explanation && <div className="small muted">{x.explanation}</div>}
                </li>
              ))}
            </ul>
          )}
        </div>
        {!!summary?.newWords.length && (
          <div>
            <div className="stat-label">{t.diaryNewWords}</div>
            <ul className="word-list">
              {summary.newWords.map((w) => (
                <li key={w.term}>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <strong lang="en">{w.term}</strong>
                    {w.translation && <span className="muted"> · {w.translation}</span>}
                  </div>
                  <SaveWordButton word={w} source="manual" />
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <details className="card">
        <summary style={{ fontWeight: 600, cursor: "pointer" }}>{t.showTranscript}</summary>
        <ol className="chat" style={{ marginTop: 12 }}>
          {c.messages.map((m, i) => (
            <li key={i} className={m.role === "user" ? "bubble me" : "bubble ai"}>
              <span className="sr-only">{m.role === "user" ? t.youSaid : t.partner}: </span>
              <span lang="en">{m.content}</span>
            </li>
          ))}
        </ol>
      </details>

      <Link href="/conversa" className="btn btn-primary">
        {t.newConversation}
      </Link>
    </>
  );
}
