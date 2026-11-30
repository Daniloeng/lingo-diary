"use client";

import Link from "next/link";
import { usePrefs } from "@/components/PrefsProvider";
import { useToday } from "@/lib/client/speech";
import type { DiaryEntry } from "@/lib/types";
import { DiaryEditor } from "./DiaryEditor";

export function formatDay(iso: string, locale: string) {
  return new Intl.DateTimeFormat(locale === "pt" ? "pt-BR" : "en-US", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(`${iso}T00:00:00Z`));
}

export function DiaryView({ entries, date }: { entries: DiaryEntry[]; date: string | null }) {
  const { t, locale } = usePrefs();
  const today = useToday();
  const current = date ?? today;
  if (!current) return null;

  const isToday = current === today;
  const history = entries.filter((e) => e.entry_date !== current && e.content.trim());

  return (
    <>
      <div className="bar diary-date">
        <h2 className="section-title" style={{ margin: 0 }}>
          {isToday ? t.diaryToday : formatDay(current, locale)}
        </h2>
        {!isToday && (
          <Link href="/diario" className="link-btn">
            {t.diaryToday}
          </Link>
        )}
      </div>

      <DiaryEditor key={current} date={current} entry={entries.find((e) => e.entry_date === current) ?? null} />

      <h2 className="section-title">{t.diaryHistory}</h2>
      {history.length === 0 ? (
        <p className="muted small">{t.diaryEmptyHistory}</p>
      ) : (
        <ul className="list" aria-label={t.diaryHistory}>
          {history.map((e) => (
            <li key={e.id}>
              <Link href={`/diario?data=${e.entry_date}`} className="card list-item">
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontWeight: 600 }}>{formatDay(e.entry_date, locale)}</div>
                  <div className="small muted clamp">{e.content}</div>
                </div>
                {e.feedback && <span className="badge">{t.generatedBadge}</span>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
