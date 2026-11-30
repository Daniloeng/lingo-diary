import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { existsSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DescribePractice, type SceneCard } from "@/app/(app)/imagens/DescribePractice";
import DescribePage from "@/app/(app)/imagens/page";
import { findScene, SCENES, TASKS } from "@/content/describe";
import { LEVELS, type Profile } from "@/lib/prefs";
import type { DescriptionFeedback } from "@/lib/types";
import { installSpeech, mockFetch } from "../fakes";
import { renderWithPrefs } from "../helpers";

const cookies = vi.hoisted(() => ({ current: {} as Record<string, string> }));
const profile = vi.hoisted(() => ({ current: { level: null } as Partial<Profile> }));

vi.mock("next/navigation", () => import("../mocks/next-navigation"));
vi.mock("next/headers", async () => {
  const { cookieStore } = await import("../helpers");
  return { cookies: async () => cookieStore(cookies.current) };
});
vi.mock("@/lib/profile", () => ({ getSession: async () => ({ profile: profile.current }) }));

beforeEach(() => {
  cookies.current = {};
  profile.current = { level: null };
});
afterEach(() => vi.unstubAllGlobals());

const scenes: SceneCard[] = SCENES.slice(0, 2).map((s) => ({ id: s.id, image: s.image, title: s.title.pt, alt: s.alt.pt }));

const feedback: DescriptionFeedback = {
  score: 72,
  scores: { language: 60, cohesion: 80, coherence: 75 },
  feedback: "Boa tentativa!",
  corrected: "The woman is cooking eggs.",
  corrections: [{ original: "is cook", fixed: "is cooking", explanation: "Present continuous." }],
  missed: ["the clock"],
  newWords: [{ term: "frying pan", translation: "frigideira" }],
};

describe("describe content", () => {
  it("has unique scenes with a picture on disk, both languages and reference details", () => {
    expect(new Set(SCENES.map((s) => s.id)).size).toBe(SCENES.length);
    for (const s of SCENES) {
      expect(existsSync(path.join(process.cwd(), "public", s.image))).toBe(true);
      expect(s.title.pt && s.title.en && s.alt.pt && s.alt.en).toBeTruthy();
      expect(s.details.length).toBeGreaterThan(100);
    }
  });

  it("asks for longer texts at higher levels", () => {
    const words = LEVELS.map((l) => TASKS[l].minWords);
    expect(words).toEqual([...words].sort((a, b) => a - b));
    expect(new Set(words).size).toBe(LEVELS.length);
  });

  it("finds a scene by id", () => {
    expect(findScene("park")?.title.en).toBe("A day in the park");
    expect(findScene("nope")).toBeNull();
  });
});

describe("describe page", () => {
  it("uses the profile level and links the other levels", async () => {
    profile.current = { level: "A2" };
    renderWithPrefs(await DescribePage({ searchParams: Promise.resolve({}) }));
    expect(screen.getByRole("link", { name: "A2" })).toHaveAttribute("aria-current", "true");
    expect(screen.getByRole("link", { name: "C1" })).toHaveAttribute("href", "/imagens?nivel=C1");
    expect(screen.getByText(`Imagem 1 de ${SCENES.length}`)).toBeInTheDocument();
    expect(screen.getByText(TASKS.A2.pt)).toBeInTheDocument();
    expect(screen.getByRole("img", { name: SCENES[0].alt.pt })).toHaveAttribute("src", SCENES[0].image);
  });

  it("opens the level in the address, in English", async () => {
    cookies.current = { "ld-lang": "en" };
    renderWithPrefs(await DescribePage({ searchParams: Promise.resolve({ nivel: "C2" }) }), { locale: "en" });
    expect(screen.getByText(TASKS.C2.en)).toBeInTheDocument();
    expect(screen.getByText("Breakfast at home")).toBeInTheDocument();
  });

  it("falls back to B1", async () => {
    renderWithPrefs(await DescribePage({ searchParams: Promise.resolve({ nivel: "Z9" }) }));
    expect(screen.getByRole("link", { name: "B1" })).toHaveAttribute("aria-current", "true");
  });
});

describe("DescribePractice", () => {
  it("checks a written description, shows the three scores and moves on", async () => {
    installSpeech();
    const fetch = mockFetch({ "POST /api/describe/check": () => ({ json: feedback }) });
    renderWithPrefs(<DescribePractice level="B1" scenes={scenes} task="Describe it." minWords={60} />);
    expect(screen.getByText("Tente usar pelo menos 60 palavras.")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Avaliar descrição" }));
    expect(screen.getByText("Escreva ou fale a sua descrição antes de avaliar.")).toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();

    await userEvent.type(screen.getByLabelText("Sua resposta"), "The woman is cook eggs");
    expect(screen.getByText("5 palavras")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Avaliar descrição" }));
    expect(await screen.findByText("72% de acerto")).toBeInTheDocument();
    expect(JSON.parse(fetch.mock.calls[0][1]!.body as string)).toEqual({ sceneId: "kitchen", level: "B1", answer: "The woman is cook eggs" });
    expect(screen.getByRole("meter", { name: "Palavras e gramática" })).toHaveAttribute("aria-valuenow", "60");
    expect(screen.getByRole("meter", { name: "Coesão" })).toHaveAttribute("aria-valuenow", "80");
    expect(screen.getByRole("meter", { name: "Coerência com a imagem" })).toHaveAttribute("aria-valuenow", "75");
    expect(screen.getByText("Boa tentativa!")).toBeInTheDocument();
    expect(screen.getByText("The woman is cooking eggs.")).toBeInTheDocument();
    expect(screen.getByText("is cook").tagName).toBe("DEL");
    expect(screen.getByText("the clock")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Salvar: frying pan" })).toBeInTheDocument();
    expect(screen.getByLabelText("Sua resposta")).toHaveAttribute("readonly");

    await userEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(screen.queryByText("72% de acerto")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Sua resposta")).toHaveValue("The woman is cook eggs");

    await userEvent.click(screen.getByRole("button", { name: "Avaliar descrição" }));
    await userEvent.click(await screen.findByRole("button", { name: "Próximo" }));
    expect(screen.getByText("Imagem 2 de 2")).toBeInTheDocument();
    expect(screen.getByLabelText("Sua resposta")).toHaveValue("");
    await userEvent.type(screen.getByLabelText("Sua resposta"), "x");
    await userEvent.click(screen.getByRole("button", { name: "Avaliar descrição" }));
    await userEvent.click(await screen.findByRole("button", { name: "Próximo" }));
    expect(screen.getByText("Imagem 1 de 2")).toBeInTheDocument();
  });

  it("shows a clean result without corrections, missed points or words", async () => {
    mockFetch({
      "POST /api/describe/check": () => ({ json: { ...feedback, feedback: "", corrections: [], missed: [], newWords: [] } }),
    });
    renderWithPrefs(<DescribePractice level="A1" scenes={scenes} task="t" minWords={15} />);
    expect(screen.getByText(/não reconhece voz/)).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Sua resposta"), "There is a cat.");
    await userEvent.click(screen.getByRole("button", { name: "Avaliar descrição" }));
    expect(await screen.findByText("Nenhum erro encontrado. Muito bem!")).toBeInTheDocument();
    expect(screen.queryByText("Você também poderia citar")).not.toBeInTheDocument();
  });

  it.each([
    ["ai_unavailable", 503, "A IA ainda não foi configurada neste app."],
    ["ai_failed", 502, "A IA não respondeu agora. Tente de novo em instantes."],
  ])("explains %s", async (error, status, message) => {
    mockFetch({ "POST /api/describe/check": () => ({ status, json: { error } }) });
    renderWithPrefs(<DescribePractice level="A1" scenes={scenes} task="t" minWords={15} />);
    await userEvent.type(screen.getByLabelText("Sua resposta"), "A cat.");
    await userEvent.click(screen.getByRole("button", { name: "Avaliar descrição" }));
    expect(await screen.findByText(message)).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Sua resposta"), "!");
    expect(screen.queryByText(message)).not.toBeInTheDocument();
  });

  it("writes what the student says", async () => {
    const speech = installSpeech();
    renderWithPrefs(<DescribePractice level="A1" scenes={scenes} task="t" minWords={15} />);
    await userEvent.click(screen.getByRole("button", { name: "Falar" }));
    const r = speech.recognitions[0];
    expect(screen.getByText("Ouvindo… fale em inglês")).toBeInTheDocument();
    act(() => r.say("There is a woman."));
    act(() => r.say("She is cooking."));
    expect(screen.getByLabelText("Sua resposta")).toHaveValue("There is a woman. She is cooking.");
    act(() => r.onerror?.({ error: "not-allowed" }));
    expect(screen.getByText("Não foi possível usar o microfone.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Parar" }));
    expect(r.stop).toHaveBeenCalled();
  });
});
