import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DiaryEditor } from "@/app/(app)/diario/DiaryEditor";
import { DiaryView } from "@/app/(app)/diario/DiaryView";
import { formatDay } from "@/lib/dates";
import { promptFor, DIARY_PROMPTS } from "@/content/prompts";
import { localIsoDate } from "@/lib/client/speech";
import { installSpeech, mockFetch } from "../fakes";
import { renderWithPrefs, router } from "../helpers";

vi.mock("next/navigation", () => import("../mocks/next-navigation"));

afterEach(() => {
  vi.unstubAllGlobals();
});

const FEEDBACK = {
  corrected: "I went to work.",
  corrections: [{ original: "I go", fixed: "I went", explanation: "Passado" }],
  newWords: [{ term: "commute", translation: "trajeto" }],
};

describe("DiaryView", () => {
  it("opens today's page and shows the history", () => {
    const today = localIsoDate();
    renderWithPrefs(
      <DiaryView
        date={null}
        entries={[
          { id: "1", entry_date: today, content: "Today text", feedback: null },
          { id: "2", entry_date: "2026-01-05", content: "January", feedback: null },
          { id: "3", entry_date: "2026-01-04", content: "  ", feedback: null },
        ]}
      />,
    );
    expect(screen.getByRole("heading", { name: "Hoje" })).toBeInTheDocument();
    expect(screen.getByRole("textbox")).toHaveValue("Today text");
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
    expect(screen.getByRole("link", { name: /January/ })).toHaveAttribute("href", "/diario?data=2026-01-05");
  });

  it("formats days in each language", () => {
    expect(formatDay("2026-11-30", "pt")).toMatch(/30/);
    expect(formatDay("2026-11-30", "en")).toMatch(/Nov/);
  });
});

describe("prompts", () => {
  it("changes every day and stays the same during the day", () => {
    expect(promptFor("2026-11-30")).toBe(promptFor("2026-11-30"));
    expect(promptFor("2026-11-30")).not.toBe(promptFor("2026-12-01"));
    expect(DIARY_PROMPTS).toContain(promptFor("1960-01-01"));
  });
});

describe("DiaryEditor", () => {
  it("counts words and saves the page", async () => {
    const fetch = mockFetch({ "PUT /api/diary": () => ({ json: {} }) });
    renderWithPrefs(<DiaryEditor date="2026-11-30" entry={null} />);
    expect(screen.getByText(promptFor("2026-11-30"))).toBeInTheDocument();
    expect(screen.getByText("0 palavras")).toBeInTheDocument();

    await userEvent.type(screen.getByRole("textbox"), "Hello");
    expect(screen.getByText("1 palavra")).toBeInTheDocument();
    await userEvent.type(screen.getByRole("textbox"), " world");
    expect(screen.getByText("2 palavras")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Salvar página" }));
    expect(await screen.findByText("Página salva")).toBeInTheDocument();
    expect(JSON.parse(fetch.mock.calls[0][1]!.body as string)).toEqual({ date: "2026-11-30", content: "Hello world" });
    expect(router.refresh).toHaveBeenCalled();

    await userEvent.type(screen.getByRole("textbox"), "!");
    expect(screen.queryByText("Página salva")).not.toBeInTheDocument();
  });

  it("shows an error when saving fails", async () => {
    mockFetch({ "PUT /api/diary": () => ({ status: 500, json: { error: "save_failed" } }) });
    renderWithPrefs(<DiaryEditor date="2026-11-30" entry={null} />);
    await userEvent.click(screen.getByRole("button", { name: "Salvar página" }));
    expect(await screen.findByText("Algo deu errado. Tente de novo.")).toBeInTheDocument();
  });

  it("asks for text before correcting", async () => {
    const fetch = mockFetch({});
    renderWithPrefs(<DiaryEditor date="2026-11-30" entry={null} />);
    await userEvent.click(screen.getByRole("button", { name: /Corrigir com IA/ }));
    expect(screen.getByText("Escreva algo antes de corrigir.")).toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("corrects with the AI and lets the user save new words", async () => {
    const fetch = mockFetch({
      "POST /api/diary/correct": () => ({ json: FEEDBACK }),
      "POST /api/vocabulary": () => ({ status: 201, json: {} }),
    });
    renderWithPrefs(<DiaryEditor date="2026-11-30" entry={{ id: "1", entry_date: "2026-11-30", content: "I go to work.", feedback: null }} />);
    await userEvent.click(screen.getByRole("button", { name: /Corrigir com IA/ }));

    expect(await screen.findByText("I went to work.")).toBeInTheDocument();
    expect(screen.getByText("Passado")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Salvar: commute" }));
    expect(await screen.findByRole("button", { name: "Salva: commute" })).toBeDisabled();
    expect(JSON.parse(fetch.mock.calls[1][1]!.body as string)).toEqual({ term: "commute", translation: "trajeto", source: "diary" });
  });

  it("hides an old correction once the edited text is saved", async () => {
    mockFetch({ "PUT /api/diary": () => ({ json: {} }) });
    renderWithPrefs(<DiaryEditor date="2026-11-30" entry={{ id: "1", entry_date: "2026-11-30", content: "I go.", feedback: FEEDBACK }} />);
    await userEvent.click(screen.getByRole("button", { name: "Salvar página" }));
    expect(screen.getByText("Correção da IA")).toBeInTheDocument();
    await userEvent.type(screen.getByRole("textbox"), " Bye.");
    await userEvent.click(screen.getByRole("button", { name: "Salvar página" }));
    await waitFor(() => expect(screen.queryByText("Correção da IA")).not.toBeInTheDocument());
  });

  it("praises a page without mistakes and hides empty word lists", () => {
    renderWithPrefs(
      <DiaryEditor
        date="2026-11-30"
        entry={{ id: "1", entry_date: "2026-11-30", content: "Fine.", feedback: { corrected: "Fine.", corrections: [], newWords: [] } }}
      />,
    );
    expect(screen.getByText("Nenhum erro encontrado. Muito bem!")).toBeInTheDocument();
    expect(screen.queryByText("Palavras para aprender")).not.toBeInTheDocument();
  });

  it.each([
    ["ai_unavailable", 503, "A IA ainda não foi configurada neste app."],
    ["ai_failed", 502, "A IA não respondeu agora. Tente de novo em instantes."],
  ])("explains %s", async (error, status, message) => {
    mockFetch({ "POST /api/diary/correct": () => ({ status, json: { error } }) });
    renderWithPrefs(<DiaryEditor date="2026-11-30" entry={{ id: "1", entry_date: "2026-11-30", content: "Hi", feedback: null }} />);
    await userEvent.click(screen.getByRole("button", { name: /Corrigir com IA/ }));
    expect(await screen.findByText(message)).toBeInTheDocument();
  });

  it("a word the user cannot save offers to try again", async () => {
    mockFetch({ "POST /api/vocabulary": () => ({ status: 500, json: { error: "save_failed" } }) });
    renderWithPrefs(<DiaryEditor date="2026-11-30" entry={{ id: "1", entry_date: "2026-11-30", content: "x", feedback: FEEDBACK }} />);
    await userEvent.click(screen.getByRole("button", { name: "Salvar: commute" }));
    expect(await screen.findByRole("button", { name: "Salvar: commute" })).toHaveTextContent("Tentar de novo");
  });

  it("explains when the browser cannot recognise speech", () => {
    renderWithPrefs(<DiaryEditor date="2026-11-30" entry={null} />);
    expect(screen.getByText(/não reconhece voz/)).toBeInTheDocument();
  });

  it("writes what the user says with the microphone", async () => {
    const speech = installSpeech();
    renderWithPrefs(<DiaryEditor date="2026-11-30" entry={{ id: "1", entry_date: "2026-11-30", content: "Hi.", feedback: null }} />);
    await userEvent.click(screen.getByRole("button", { name: "Falar" }));
    const r = speech.recognitions[0];
    expect(r.lang).toBe("en-US");
    expect(r.start).toHaveBeenCalled();
    expect(screen.getByText("Ouvindo… fale em inglês")).toBeInTheDocument();

    act(() => r.say("I am happy"));
    act(() => r.say("ignored", false));
    expect(screen.getByRole("textbox")).toHaveValue("Hi. I am happy");

    act(() => r.onerror?.({ error: "no-speech" }));
    expect(screen.queryByText("Não foi possível usar o microfone.")).not.toBeInTheDocument();
    act(() => r.onerror?.({ error: "not-allowed" }));
    expect(screen.getByText("Não foi possível usar o microfone.")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Parar" }));
    expect(r.stop).toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Falar" })).toHaveAttribute("aria-pressed", "false");
  });

  it("starts a new text from speech and stops listening when correcting", async () => {
    const speech = installSpeech();
    mockFetch({ "POST /api/diary/correct": () => ({ json: FEEDBACK }) });
    renderWithPrefs(<DiaryEditor date="2026-11-30" entry={null} />);
    await userEvent.click(screen.getByRole("button", { name: "Falar" }));
    act(() => speech.recognitions[0].say("Good morning"));
    expect(screen.getByRole("textbox")).toHaveValue("Good morning");
    await userEvent.click(screen.getByRole("button", { name: /Corrigir com IA/ }));
    expect(speech.recognitions[0].stop).toHaveBeenCalled();
    await waitFor(() => expect(screen.getByText("I went to work.")).toBeInTheDocument());
  });

  it("shows an error when the microphone cannot start", async () => {
    const speech = installSpeech();
    renderWithPrefs(<DiaryEditor date="2026-11-30" entry={null} />);
    const original = speech.recognitions;
    vi.stubGlobal(
      "webkitSpeechRecognition",
      class {
        start() {
          throw new Error("busy");
        }
        stop() {}
      },
    );
    await userEvent.click(screen.getByRole("button", { name: "Falar" }));
    expect(screen.getByText("Não foi possível usar o microfone.")).toBeInTheDocument();
    expect(original).toHaveLength(0);
  });
});
