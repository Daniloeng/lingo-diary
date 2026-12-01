import Link from "next/link";
import { SCENES, TASKS } from "@/content/describe";
import { getDevicePrefs } from "@/lib/i18n/server";
import { isLevel, LEVELS, type Level } from "@/lib/prefs";
import { getSession } from "@/lib/profile";
import { DescribePractice } from "./DescribePractice";

type Search = { nivel?: string | string[] };

export default async function DescribePage({ searchParams }: { searchParams: Promise<Search> }) {
  const [params, { t, locale }, { profile }] = await Promise.all([searchParams, getDevicePrefs(), getSession()]);
  const level: Level = isLevel(params.nivel) ? params.nivel : (profile.level ?? "B1");
  const scenes = SCENES.map((s) => ({ id: s.id, image: s.image, title: s.title[locale], alt: s.alt[locale] }));
  const task = TASKS[level];

  return (
    <>
      <nav className="chips" aria-label={t.levelLabel}>
        {LEVELS.map((l) => (
          <Link key={l} href={`/imagens?nivel=${l}`} className={l === level ? "chip active" : "chip"} aria-current={l === level ? "true" : undefined}>
            {l}
          </Link>
        ))}
      </nav>
      <DescribePractice key={level} level={level} scenes={scenes} task={task[locale]} minWords={task.minWords} />
    </>
  );
}
