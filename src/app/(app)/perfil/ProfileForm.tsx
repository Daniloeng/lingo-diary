"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icon } from "@/components/Icon";
import { InstallButton } from "@/components/InstallButton";
import { usePrefs } from "@/components/PrefsProvider";
import { VoicePicker } from "@/components/VoicePicker";
import { LEVELS, type Level } from "@/lib/prefs";

type SaveState = "idle" | "saving" | "saved" | "error";

export function ProfileForm({
  email,
  initialName,
  initialLevel,
}: {
  email: string;
  initialName: string;
  initialLevel: Level | null;
}) {
  const router = useRouter();
  const { t, locale, setLocale, resolvedTheme, setTheme, saveProfile } = usePrefs();
  const [name, setName] = useState(initialName);
  const [savedName, setSavedName] = useState(initialName);
  const [level, setLevel] = useState<Level | null>(initialLevel);
  const [nameState, setNameState] = useState<SaveState>("idle");
  const [levelState, setLevelState] = useState<SaveState>("idle");

  async function pickLevel(next: Level) {
    const previous = level;
    setLevel(next);
    setLevelState("saving");
    const ok = await saveProfile({ level: next });
    if (!ok) setLevel(previous);
    setLevelState(ok ? "saved" : "error");
    if (ok) router.refresh();
  }

  async function onSaveName(event: React.FormEvent) {
    event.preventDefault();
    const clean = name.trim();
    setNameState("saving");
    const ok = await saveProfile({ display_name: clean || null });
    setNameState(ok ? "saved" : "error");
    if (ok) {
      setSavedName(clean);
      router.refresh();
    }
  }

  const initial = (savedName || email || "?").trim().charAt(0).toUpperCase();

  return (
    <>
      <div className="card profile-head">
        <div className="avatar-lg" aria-hidden="true">
          {initial}
        </div>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 17, fontWeight: 700 }}>{savedName || email}</div>
          <div className="small muted" style={{ overflowWrap: "anywhere" }}>
            {email}
          </div>
        </div>
      </div>

      <form className="row" onSubmit={onSaveName}>
        <label className="field">
          {t.displayName}
          <input
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setNameState("idle");
            }}
            autoComplete="nickname"
            maxLength={60}
          />
        </label>
        <button
          type="submit"
          className="btn"
          style={{ height: 48 }}
          disabled={nameState === "saving" || name.trim() === savedName.trim()}
        >
          {nameState === "saved" ? t.saved : t.save}
        </button>
      </form>
      {nameState === "error" && (
        <div className="notice error" role="alert">
          {t.saveError}
        </div>
      )}

      <div className="stack">
        <div className="field" id="lang-label">
          {t.uiLang}
        </div>
        <div className="segmented" role="group" aria-labelledby="lang-label">
          <button type="button" aria-pressed={locale === "pt"} onClick={() => setLocale("pt")}>
            Português
          </button>
          <button type="button" aria-pressed={locale === "en"} onClick={() => setLocale("en")}>
            English
          </button>
        </div>
      </div>

      <div className="stack">
        <div className="field" id="theme-label">
          {t.themeLabel}
        </div>
        <div className="segmented" role="group" aria-labelledby="theme-label">
          <button type="button" aria-pressed={resolvedTheme === "light"} onClick={() => setTheme("light")}>
            {t.light}
          </button>
          <button type="button" aria-pressed={resolvedTheme === "dark"} onClick={() => setTheme("dark")}>
            {t.dark}
          </button>
        </div>
      </div>

      <VoicePicker />

      <div className="stack">
        <div className="field" id="level-label">
          {t.studyLevel}
        </div>
        <div className="level-grid" role="group" aria-labelledby="level-label">
          {LEVELS.map((l) => (
            <button
              key={l}
              type="button"
              className="chip"
              aria-pressed={level === l}
              onClick={() => pickLevel(l)}
              disabled={levelState === "saving"}
            >
              {l}
            </button>
          ))}
        </div>
        <div className="small muted">{t.levelHelp}</div>
        {levelState === "error" && (
          <div className="notice error" role="alert">
            {t.saveError}
          </div>
        )}
        <Link href="/nivelamento" className="link-btn small">
          {t.placement}: {t.placementSub.toLowerCase()}
        </Link>
      </div>

      <div className="sync-note">
        <Icon name="sync" size={20} />
        {t.sync}
      </div>

      <InstallButton />

      <form action="/auth/signout" method="post" className="stack">
        <button type="submit" className="btn btn-danger">
          {t.logout}
        </button>
      </form>
    </>
  );
}
