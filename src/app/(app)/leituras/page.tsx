import Link from "next/link";
import { KIND_LABEL, libraryFor, readingMinutes } from "@/content/readings";
import { isAIConfigured } from "@/lib/ai";
import { getDevicePrefs } from "@/lib/i18n/server";
import { isLevel, LEVELS, type Level } from "@/lib/prefs";
import { getSession } from "@/lib/profile";
import { createClient } from "@/lib/supabase/server";
import type { Reading, ReadingKind } from "@/lib/types";
import { GenerateReading } from "./GenerateReading";

const KINDS: ReadingKind[] = ["text", "article", "book"];

type Search = { nivel?: string | string[]; tipo?: string | string[] };

export default async function ReadingsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const [params, { t }, { profile }] = await Promise.all([searchParams, getDevicePrefs(), getSession()]);
  const level: Level = isLevel(params.nivel) ? params.nivel : (profile.level ?? "B1");
  const kind = KINDS.find((k) => k === params.tipo) ?? null;

  const supabase = await createClient();
  const { data: mine } = await supabase
    .from("readings")
    .select("id, level, kind, title, body, created_at")
    .eq("level", level)
    .order("created_at", { ascending: false })
    .limit(30);

  const readings: Reading[] = [
    ...(mine ?? []).map((r) => ({ ...r, questions: [], generated: true, minutes: readingMinutes(r.body) }) as Reading),
    ...libraryFor(level),
  ].filter((r) => !kind || r.kind === kind);

  const href = (next: { nivel?: Level; tipo?: ReadingKind | null }) => {
    const q = new URLSearchParams({ nivel: next.nivel ?? level });
    const tipo = next.tipo === undefined ? kind : next.tipo;
    if (tipo) q.set("tipo", tipo);
    return `/leituras?${q}`;
  };

  return (
    <>
      <nav className="chips" aria-label={t.levelLabel}>
        {LEVELS.map((l) => (
          <Link key={l} href={href({ nivel: l })} className={l === level ? "chip active" : "chip"} aria-current={l === level ? "true" : undefined}>
            {l}
          </Link>
        ))}
      </nav>
      <nav className="segmented tabs" aria-label={t.kindField}>
        {[null, ...KINDS].map((k) => (
          <Link key={k ?? "all"} href={href({ tipo: k })} className={k === kind ? "active" : undefined} aria-current={k === kind ? "true" : undefined}>
            {k ? t[KIND_LABEL[k]] : t.kindAll}
          </Link>
        ))}
      </nav>

      {readings.length === 0 ? (
        <p className="muted small">{t.readEmpty}</p>
      ) : (
        <ul className="list">
          {readings.map((r) => (
            <li key={r.id}>
              <Link href={`/leituras/${r.id}`} className="card list-item">
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontWeight: 600 }} lang="en">
                    {r.title}
                  </div>
                  <div className="small muted">
                    {r.level} · {t[KIND_LABEL[r.kind]]} · {t.minutes(r.minutes ?? 1)}
                  </div>
                </div>
                {r.generated && <span className="badge">{t.generatedBadge}</span>}
              </Link>
            </li>
          ))}
        </ul>
      )}

      {isAIConfigured() && <GenerateReading level={level} />}
    </>
  );
}
