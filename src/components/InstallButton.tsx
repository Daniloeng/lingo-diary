"use client";

import { useEffect, useState } from "react";
import { Icon } from "./Icon";
import { usePrefs } from "./PrefsProvider";

type InstallPromptEvent = Event & { prompt: () => Promise<void> };

/** Shows how to add the app to the home screen, with a button where the browser allows it. */
export function InstallButton() {
  const { t } = usePrefs();
  const [prompt, setPrompt] = useState<InstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (standalone) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- read once from the browser
      setInstalled(true);
      return;
    }
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setPrompt(e as InstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  if (installed) return null;

  return (
    <div className="card stack">
      <div style={{ fontWeight: 700 }}>{t.installTitle}</div>
      <div className="small muted">{t.installSub}</div>
      {prompt && (
        <button
          type="button"
          className="btn btn-primary"
          onClick={async () => {
            await prompt.prompt();
            setPrompt(null);
          }}
        >
          <Icon name="download" size={20} />
          {t.installButton}
        </button>
      )}
    </div>
  );
}
