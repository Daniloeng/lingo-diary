"use client";

import { useState } from "react";
import { usePrefs } from "@/components/PrefsProvider";
import { Icon } from "@/components/Icon";
import { canSpeak, getSavedVoice, rankVoices, saveVoice, speak, useBrowserCheck, useVoices } from "@/lib/client/speech";

const SAMPLE = "Hello! This is how your reading texts will sound.";

/** Lets the person choose which English voice reads texts aloud. Saved on this device. */
export function VoicePicker() {
  const { t } = usePrefs();
  const supported = useBrowserCheck(canSpeak);
  const voices = rankVoices(useVoices());
  const [selected, setSelected] = useState<string>(() => (typeof window === "undefined" ? "" : (getSavedVoice() ?? "")));

  if (!supported) return null;

  function choose(name: string) {
    setSelected(name);
    saveVoice(name || null);
    speak(SAMPLE, { voice: name || null });
  }

  return (
    <div className="stack" id="voz">
      <label className="field">
        {t.voiceLabel}
        <select value={selected} onChange={(e) => choose(e.target.value)}>
          <option value="">{t.voiceAuto}</option>
          {voices.map((v) => (
            <option key={v.name} value={v.name}>
              {v.name} ({v.lang})
            </option>
          ))}
        </select>
      </label>
      <button type="button" className="btn" onClick={() => speak(SAMPLE, { voice: selected || null })}>
        <Icon name="volume" size={18} />
        {t.voiceTry}
      </button>
      <div className="small muted">{voices.length ? t.voiceHelp : t.voiceNone}</div>
    </div>
  );
}
