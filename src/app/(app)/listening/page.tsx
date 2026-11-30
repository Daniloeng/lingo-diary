import Link from "next/link";
import { comprehensionFor, dictationFor } from "@/content/listening";
import { getDevicePrefs } from "@/lib/i18n/server";
import { isLevel, LEVELS, type Level } from "@/lib/prefs";
import { getSession } from "@/lib/profile";
import type { ListeningMode } from "@/lib/types";
import { ListeningPractice } from "./ListeningPractice";

type Search = { nivel?: string | string[]; modo?: string | string[] };

export default async function ListeningPage({ searchParams }: { searchParams: Promise<Search> }) {
  const [params, { t }, { profile }] = await Promise.all([searchParams, getDevicePrefs(), getSession()]);
  const level: Level = isLevel(params.nivel) ? params.nivel : (profile.level ?? "B1");
  const mode: ListeningMode = params.modo === "compreensao" ? "comprehension" : "dictation";
  const items = mode === "dictation" ? dictationFor(level) : comprehensionFor(level);
  const href = (l: Level, m: ListeningMode) => `/listening?nivel=${l}&modo=${m === "dictation" ? "ditado" : "compreensao"}`;

  return (
    <>
      <nav className="chips" aria-label={t.levelLabel}>
        {LEVELS.map((l) => (
          <Link key={l} href={href(l, mode)} className={l === level ? "chip active" : "chip"} aria-current={l === level ? "true" : undefined}>
            {l}
          </Link>
        ))}
      </nav>
      <nav className="segmented tabs two" aria-label={t.listen}>
        {(["dictation", "comprehension"] as const).map((m) => (
          <Link key={m} href={href(level, m)} className={m === mode ? "active" : undefined} aria-current={m === mode ? "true" : undefined}>
            {m === "dictation" ? t.modeDictation : t.modeComprehension}
          </Link>
        ))}
      </nav>
      <ListeningPractice key={`${level}-${mode}`} mode={mode} items={items} />
    </>
  );
}
