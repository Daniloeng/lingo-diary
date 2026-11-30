import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FlashcardReview } from "@/app/(app)/flashcards/FlashcardReview";
import { PlacementTest } from "@/app/(app)/nivelamento/PlacementTest";
import { GoalPicker } from "@/app/(app)/progresso/GoalPicker";
import { Reader } from "@/app/(app)/leituras/[id]/Reader";
import { PrefsProvider, ProfileSync } from "@/components/PrefsProvider";
import { TimeZoneCookie } from "@/components/TimeZoneCookie";
import { PLACEMENT_QUESTIONS } from "@/content/placement";
import type { VocabularyItem } from "@/lib/types";
import { installSpeech, mockFetch } from "../fakes";
import { renderWithPrefs, router } from "../helpers";

const update = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => import("../mocks/next-navigation"));
vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({ from: () => ({ update: (f: unknown) => ({ eq: async () => update(f) }) }) }),
}));

beforeEach(() => {
  update.mockResolvedValue({ error: null });
});
afterEach(() => {
  vi.unstubAllGlobals();
});

const card = (over: Partial<VocabularyItem>): VocabularyItem => ({
  id: "11111111-1111-4111-8111-111111111111",
  term: "commute",
  translation: "trajeto",
  meaning: "A trip to work",
  ipa: "/kəˈmjuːt/",
  example: "The commute is long.",
  source: "reading",
  created_at: "2026-11-30",
  ...over,
});

describe("FlashcardReview", () => {
  it("shows the card, flips it, grades it and finishes", async () => {
    const speech = installSpeech();
    const fetch = mockFetch({
      "POST /api/vocabulary/11111111-1111-4111-8111-111111111111/review": () => ({ json: {} }),
      "POST /api/vocabulary/22222222-2222-4222-8222-222222222222/review": () => ({ json: {} }),
    });
    renderWithPrefs(<FlashcardReview total={5} cards={[card({}), card({ id: "22222222-2222-4222-8222-222222222222", term: "tree", translation: null, meaning: null, ipa: null, example: null })]} />);
    expect(screen.getByText("1 de 2 · 2 cartões para revisar")).toBeInTheDocument();
    expect(screen.queryByText("trajeto")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Ouvir: commute" }));
    expect(speech.spoken[0].text).toBe("commute");

    await userEvent.click(screen.getByRole("button", { name: "Mostrar resposta" }));
    expect(screen.getByText("trajeto")).toBeInTheDocument();
    expect(screen.getByText("“The commute is long.”")).toBeInTheDocument();

    // "Again" sends the card to the end of the queue.
    await userEvent.click(screen.getByRole("button", { name: "Errei" }));
    expect(screen.getByText("tree")).toBeInTheDocument();
    expect(JSON.parse(fetch.mock.calls[0][1]!.body as string)).toEqual({ grade: "again" });

    await userEvent.click(screen.getByRole("button", { name: "Mostrar resposta" }));
    await userEvent.click(screen.getByRole("button", { name: "Fácil" }));
    expect(screen.getByText("2 de 2 · 1 cartão para revisar")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Mostrar resposta" }));
    await userEvent.click(screen.getByRole("button", { name: "Bom" }));
    expect(screen.getByRole("status")).toHaveTextContent("Revisão de hoje concluída!");
  });

  it("shows an error when a grade is not saved", async () => {
    mockFetch({ "POST /api/vocabulary/11111111-1111-4111-8111-111111111111/review": () => ({ status: 500, json: {} }) });
    renderWithPrefs(<FlashcardReview total={1} cards={[card({})]} />);
    await userEvent.click(screen.getByRole("button", { name: "Mostrar resposta" }));
    await userEvent.click(screen.getByRole("button", { name: "Difícil" }));
    expect(await screen.findByText("Algo deu errado. Tente de novo.")).toBeInTheDocument();
    expect(screen.getByText("commute")).toBeInTheDocument();
  });

  it("explains how to get cards, and when nothing is due", () => {
    const { unmount } = renderWithPrefs(<FlashcardReview total={0} cards={[]} />);
    expect(screen.getByText(/Salve palavras no Diário/)).toBeInTheDocument();
    unmount();
    renderWithPrefs(<FlashcardReview total={3} cards={[]} />);
    expect(screen.getByText("Revisão de hoje concluída!")).toBeInTheDocument();
  });
});

describe("GoalPicker", () => {
  it("saves the goal, and goes back when it fails", async () => {
    let ok = true;
    const fetch = mockFetch({ "PUT /api/progress/goal": () => (ok ? { json: {} } : { status: 500, json: {} }) });
    renderWithPrefs(<GoalPicker goal={3} />);
    expect(screen.getByRole("button", { name: "3 atividades" })).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(screen.getByRole("button", { name: "5 atividades" }));
    expect(screen.getByRole("button", { name: "5 atividades" })).toHaveAttribute("aria-pressed", "true");
    expect(JSON.parse(fetch.mock.calls[0][1]!.body as string)).toEqual({ goal: 5 });
    expect(router.refresh).toHaveBeenCalled();

    ok = false;
    await userEvent.click(screen.getByRole("button", { name: "1 atividade" }));
    expect(await screen.findByText("Não foi possível salvar. Tente de novo.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "5 atividades" })).toHaveAttribute("aria-pressed", "true");
  });
});

describe("PlacementTest", () => {
  async function renderTest() {
    render(
      <PrefsProvider initialLocale="pt" initialTheme="light">
        <ProfileSync profile={{ id: "u1", display_name: "Ana", ui_lang: "pt", theme: "light", level: "A2" }} />
        <PlacementTest current="A2" />
      </PrefsProvider>,
    );
    await act(async () => {});
  }

  it("asks every question, suggests a level and saves it", async () => {
    const fetch = mockFetch({ "POST /api/progress/log": () => ({ status: 204 }) });
    await renderTest();
    expect(screen.getByText("A2")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Fazer o teste" }));
    for (const [i, q] of PLACEMENT_QUESTIONS.entries()) {
      expect(screen.getByText(`Pergunta ${i + 1} de 18`)).toBeInTheDocument();
      if (["A1", "A2", "B1"].includes(q.level)) await userEvent.click(screen.getByRole("button", { name: q.options[q.answer] }));
      else await userEvent.click(screen.getByRole("button", { name: "Não sei" }));
    }
    expect(screen.getByRole("status")).toHaveTextContent("B1");
    expect(screen.getByText("Você acertou 9 de 18.")).toBeInTheDocument();
    expect(JSON.parse(fetch.mock.calls[0][1]!.body as string)).toEqual({ kind: "placement", ref: "test" });

    await userEvent.click(screen.getByRole("button", { name: "Usar este nível" }));
    expect(await screen.findByRole("button", { name: "Nível salvo no seu perfil" })).toBeDisabled();
    expect(update).toHaveBeenCalledWith({ level: "B1" });

    await userEvent.click(screen.getByRole("button", { name: "Refazer o teste" }));
    expect(screen.getByText("Pergunta 1 de 18")).toBeInTheDocument();
  });

  it("says when the level could not be saved", async () => {
    mockFetch({ "POST /api/progress/log": () => ({ status: 500 }) });
    update.mockResolvedValue({ error: { message: "x" } });
    await renderTest();
    await userEvent.click(screen.getByRole("button", { name: "Fazer o teste" }));
    for (let i = 0; i < 18; i++) await userEvent.click(screen.getByRole("button", { name: "Não sei" }));
    expect(screen.getByRole("status")).toHaveTextContent("A1");
    await userEvent.click(screen.getByRole("button", { name: "Usar este nível" }));
    expect(await screen.findByText("Não foi possível salvar. Tente de novo.")).toBeInTheDocument();
  });
});

describe("activity tracking in the browser", () => {
  it("TimeZoneCookie saves the device time zone once", () => {
    render(<TimeZoneCookie />);
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    expect(document.cookie).toContain(`ld-tz=${encodeURIComponent(tz)}`);
    render(<TimeZoneCookie />);
  });

  it("finishing a reading's questions counts as an activity", async () => {
    const fetch = mockFetch({ "POST /api/progress/log": () => ({ status: 204 }) });
    renderWithPrefs(
      <Reader reading={{ id: "a1-my-morning", level: "A1", kind: "text", title: "T", body: "Hi.", questions: [{ question: "Q?", options: ["Yes", "No"], answer: 0 }] }} />,
    );
    await userEvent.click(screen.getByRole("radio", { name: "Yes" }));
    await userEvent.click(screen.getByRole("button", { name: "Conferir" }));
    expect(JSON.parse(fetch.mock.calls[0][1]!.body as string)).toEqual({ kind: "reading", ref: "a1-my-morning" });
  });
});
