import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PrefsProvider } from "@/components/PrefsProvider";
import { VoicePicker } from "@/components/VoicePicker";
import {
  getSavedVoice,
  isEnglishVoice,
  pickVoice,
  rankVoices,
  saveVoice,
  speak,
  VOICE_KEY,
  voiceScore,
} from "@/lib/client/speech";
import { installSpeech } from "../fakes";

vi.mock("next/navigation", () => import("../mocks/next-navigation"));

const v = (name: string, lang = "en-US") => ({ name, lang, localService: true });

afterEach(() => {
  vi.unstubAllGlobals();
  window.localStorage.clear();
});

describe("voice ranking", () => {
  it("only keeps English voices", () => {
    expect(isEnglishVoice(v("Luciana", "pt-BR"))).toBe(false);
    expect(isEnglishVoice(v("Daniel", "en-GB"))).toBe(true);
    expect(isEnglishVoice(v("Old", "en_US"))).toBe(true);
    expect(isEnglishVoice(v("Bare", "en"))).toBe(true);
  });

  it("puts natural voices first and hoarse novelty voices last", () => {
    expect(voiceScore(v("Microsoft Aria Online (Natural) - English (United States)"))).toBeGreaterThan(
      voiceScore(v("Samantha")),
    );
    expect(voiceScore(v("Google US English"))).toBeGreaterThan(voiceScore(v("Some Voice")));
    expect(voiceScore(v("Albert"))).toBeLessThan(0);
    expect(voiceScore(v("Daniel", "en-GB"))).toBeGreaterThan(voiceScore(v("Other", "en-AU")));

    const ranked = rankVoices([v("Fred"), v("Luciana", "pt-BR"), v("Zed"), v("Ava (Premium)"), v("Alex")]);
    expect(ranked.map((x) => x.name)).toEqual(["Ava (Premium)", "Alex", "Zed", "Fred"]);
  });

  it("uses the saved voice when it still exists, otherwise the best one", () => {
    const voices = [v("Fred"), v("Samantha")];
    expect(pickVoice(voices, "Fred")?.name).toBe("Fred");
    expect(pickVoice(voices, "Gone")?.name).toBe("Samantha");
    expect(pickVoice(voices, null)?.name).toBe("Samantha");
    expect(pickVoice([v("Luciana", "pt-BR")], null)).toBeNull();
  });

  it("saves and clears the choice on this device", () => {
    expect(getSavedVoice()).toBeNull();
    saveVoice("Samantha");
    expect(window.localStorage.getItem(VOICE_KEY)).toBe("Samantha");
    expect(getSavedVoice()).toBe("Samantha");
    saveVoice(null);
    expect(getSavedVoice()).toBeNull();
  });

  it("survives blocked storage", () => {
    const get = vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    const set = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(getSavedVoice()).toBeNull();
    expect(() => saveVoice("x")).not.toThrow();
    get.mockRestore();
    set.mockRestore();
  });
});

describe("speak() with voices", () => {
  it("reads with the saved voice, or the best English one", () => {
    const speech = installSpeech();
    speech.setVoices([v("Albert"), v("Samantha"), v("Daniel", "en-GB")]);

    speak("Hello");
    expect(speech.spoken[0].voice).toMatchObject({ name: "Samantha" });
    expect(speech.spoken[0].lang).toBe("en-US");

    saveVoice("Daniel");
    speak("Hello");
    expect(speech.spoken[1].voice).toMatchObject({ name: "Daniel" });
    expect(speech.spoken[1].lang).toBe("en-GB");

    speak("Hello", { voice: "Albert" });
    expect(speech.spoken[2].voice).toMatchObject({ name: "Albert" });
  });

  it("falls back to en-US when there are no voices", () => {
    const speech = installSpeech();
    speak("Hi");
    expect(speech.spoken[0].voice).toBeNull();
    expect(speech.spoken[0].lang).toBe("en-US");
  });
});

async function renderPicker() {
  render(
    <PrefsProvider initialLocale="pt" initialTheme="light">
      <VoicePicker />
    </PrefsProvider>,
  );
  await act(async () => {});
}

describe("VoicePicker", () => {
  it("lists English voices best first, loads late voices and plays a sample on choice", async () => {
    const speech = installSpeech();
    await renderPicker();
    expect(screen.getByText(/não tem vozes em inglês/)).toBeInTheDocument();

    act(() => speech.setVoices([v("Fred"), v("Luciana", "pt-BR"), v("Samantha")]));
    const select = screen.getByLabelText("Voz da leitura em inglês");
    const options = [...select.querySelectorAll("option")].map((o) => o.textContent);
    expect(options).toEqual(["Automática (a mais natural disponível)", "Samantha (en-US)", "Fred (en-US)"]);
    expect(screen.getByText(/Natural, Neural, Premium/)).toBeInTheDocument();

    await userEvent.selectOptions(select, "Fred");
    expect(getSavedVoice()).toBe("Fred");
    expect(speech.spoken.at(-1)?.voice).toMatchObject({ name: "Fred" });

    await userEvent.click(screen.getByRole("button", { name: "Ouvir exemplo" }));
    expect(speech.spoken).toHaveLength(2);
    expect(speech.spoken.at(-1)?.voice).toMatchObject({ name: "Fred" });

    await userEvent.selectOptions(select, "");
    expect(getSavedVoice()).toBeNull();
    expect(speech.spoken.at(-1)?.voice).toMatchObject({ name: "Samantha" });
  });

  it("starts with the saved voice selected", async () => {
    const speech = installSpeech();
    speech.setVoices([v("Fred"), v("Samantha")]);
    saveVoice("Fred");
    await renderPicker();
    expect(screen.getByLabelText("Voz da leitura em inglês")).toHaveValue("Fred");
  });

  it("is hidden when the browser cannot speak", async () => {
    await renderPicker();
    expect(screen.queryByLabelText("Voz da leitura em inglês")).toBeNull();
  });
});

describe("voices that load late", () => {
  it("uses voices that arrive after the page loaded", async () => {
    const { warmUpVoices } = await import("@/lib/client/speech");
    const speech = installSpeech();
    expect(warmUpVoices()).toEqual([]);
    speech.setVoices([v("Albert"), v("Samantha")]);
    speak("Hi");
    expect(speech.spoken[0].voice).toMatchObject({ name: "Samantha" });
  });

  it("does nothing without speech support", async () => {
    const { warmUpVoices } = await import("@/lib/client/speech");
    expect(warmUpVoices()).toEqual([]);
  });
});
