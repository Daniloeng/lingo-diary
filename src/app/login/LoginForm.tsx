"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icon } from "@/components/Icon";
import { usePrefs } from "@/components/PrefsProvider";
import { createClient } from "@/lib/supabase/client";

type Mode = "signIn" | "signUp";
type Status = { kind: "error" | "ok"; text: string } | null;

export function LoginForm({ callbackFailed }: { callbackFailed: boolean }) {
  const router = useRouter();
  const { t, locale, theme } = usePrefs();
  const [mode, setMode] = useState<Mode>("signIn");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<Status>(
    callbackFailed ? { kind: "error", text: t.callbackError } : null,
  );

  const callbackUrl = () => `${window.location.origin}/auth/callback`;

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    const name = String(form.get("name") ?? "").trim();

    setBusy(true);
    setStatus(null);
    const supabase = createClient();

    if (mode === "signIn") {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        setStatus({ kind: "error", text: t.authError });
        setBusy(false);
        return;
      }
      router.replace("/");
      router.refresh();
      return;
    }

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: callbackUrl(),
        // Stored with the account, so the profile starts with this device's choices.
        data: { full_name: name, ui_lang: locale, theme },
      },
    });
    setBusy(false);
    if (error) {
      setStatus({ kind: "error", text: error.message });
      return;
    }
    if (data.session) {
      // E-mail confirmation is off in Supabase: the user is already signed in.
      router.replace("/");
      router.refresh();
      return;
    }
    setStatus({ kind: "ok", text: t.checkEmail });
  }

  async function onGoogle() {
    setBusy(true);
    setStatus(null);
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: callbackUrl() },
    });
    if (error) {
      setStatus({ kind: "error", text: error.message });
      setBusy(false);
    }
  }

  const signUp = mode === "signUp";

  return (
    <div className="auth-form">
      {status && (
        <div className={`notice ${status.kind}`} role={status.kind === "error" ? "alert" : "status"}>
          {status.text}
        </div>
      )}
      <form className="auth-form" onSubmit={onSubmit}>
        {signUp && (
          <label className="field">
            {t.name}
            <input name="name" type="text" autoComplete="name" required />
          </label>
        )}
        <label className="field">
          {t.email}
          <input name="email" type="email" autoComplete="email" placeholder="voce@email.com" required />
        </label>
        <label className="field">
          {t.password}
          <input
            name="password"
            type="password"
            autoComplete={signUp ? "new-password" : "current-password"}
            minLength={6}
            placeholder={signUp ? t.passwordHint : "••••••••"}
            required
          />
        </label>
        <button type="submit" className="btn btn-primary" disabled={busy} style={{ marginTop: 8 }}>
          {busy ? t.working : signUp ? t.signUp : t.signIn}
        </button>
      </form>
      <div className="divider">{t.or}</div>
      <button type="button" className="btn" onClick={onGoogle} disabled={busy}>
        <Icon name="google" size={20} />
        {t.google}
      </button>
      <p className="auth-switch">
        {signUp ? t.haveAccount : t.noAccount}{" "}
        <button
          type="button"
          className="link-btn"
          onClick={() => {
            setMode(signUp ? "signIn" : "signUp");
            setStatus(null);
          }}
        >
          {signUp ? t.signIn : t.signUp}
        </button>
      </p>
    </div>
  );
}
