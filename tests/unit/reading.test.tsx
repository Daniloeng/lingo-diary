import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GenerateReading } from "@/app/(app)/leituras/GenerateReading";
import { Reader, tokenize } from "@/app/(app)/leituras/[id]/Reader";
import { findLibraryReading, libraryFor, LIBRARY, readingMinutes } from "@/content/readings";
import { LEVELS } from "@/lib/prefs";
import type { Reading } from "@/lib/types";
import { installSpeech, mockFetch } from "../fakes";
import { renderWithPrefs, router } from "../helpers";

vi.mock("next/navigation", () => import("../mocks/next-navigation"));

afterEach(() => {
  vi.unstubAllGlobals();
});

const READING: Reading = {
  id: "r1",
  level: "B1",
  kind: "book",
  title: "The Test",
  body: "Maria's train is late. She waits!\n\nThe end.",
  questions: [
    { question: "Is the train late?", options: ["Yes", "No"], answer: 0 },
    { question: "Who waits?", options: ["Tom", "Maria"], answer: 1 },
  ],
  minutes: 1,
};

describe("library", () => {
  it("has original texts with questions for every level", () => {
    for (const level of LEVELS) expect(libraryFor(level).length).toBeGreaterThanOrEqual(2);
    for (const r of LIBRARY) {
      expect(r.questions.length).toBeGreaterThanOrEqual(2);
      for (const q of r.questions) expect(q.options[q.answer]).toBeDefined();
    }
    expect(new Set(LIBRARY.map((r) => r.id)).size).toBe(LIBRARY.length);
  });

  it("finds a text by id and estimates reading time", () => {
    expect(findLibraryReading("b1-lighthouse-1")?.minutes).toBe(2);
    expect(findLibraryReading("nope")).toBeNull();
    expect(readingMinutes("one two")).toBe(1);
  });
});

describe("tokenize", () => {
  it("splits paragraphs, sentences and words, keeping punctuation", () => {
    const [first, second] = tokenize(READING.body);
    expect(first).toHaveLength(2);
    expect(first[0].filter((p) => p.isWord).map((p) => p.text)).toEqual(["Maria's", "train", "is", "late"]);
    expect(first[0].map((p) => p.text).join("")).toBe("Maria's train is late.");
    expect(second[0].map((p) => p.text).join("")).toBe("The end.");
  });
});

describe("Reader", () => {
  it("looks up a tapped word, reads it aloud and saves it with its sentence", async () => {
    const speech = installSpeech();
    const fetch = mockFetch({
      "POST /api/lookup": () => ({ json: { term: "train", ipa: "/treɪn/", translation: "trem", meaning: "A vehicle." } }),
      "POST /api/vocabulary": () => ({ status: 201, json: {} }),
    });
    renderWithPrefs(<Reader reading={READING} />);
    expect(screen.getByText(/B1 · Livros · 1 min/)).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "train" }));
    const sheet = screen.getByRole("dialog", { name: "train" });
    expect(await within(sheet).findByText("trem")).toBeInTheDocument();
    expect(within(sheet).getByText("/treɪn/")).toBeInTheDocument();
    expect(JSON.parse(fetch.mock.calls[0][1]!.body as string)).toEqual({ word: "train", sentence: "Maria's train is late." });

    await userEvent.click(within(sheet).getByRole("button", { name: "Ouvir" }));
    expect(speech.spoken.at(-1)).toMatchObject({ text: "train", lang: "en-US", rate: 0.8 });

    await userEvent.click(within(sheet).getByRole("button", { name: "Salvar: train" }));
    expect(JSON.parse(fetch.mock.calls[1][1]!.body as string)).toEqual({
      term: "train",
      translation: "trem",
      meaning: "A vehicle.",
      ipa: "/treɪn/",
      example: "Maria's train is late.",
      source: "reading",
    });

    await userEvent.click(within(sheet).getByRole("button", { name: "Fechar" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("says when a word is not found", async () => {
    mockFetch({ "POST /api/lookup": () => ({ json: { term: "waits", ipa: null, translation: null, meaning: null } }) });
    renderWithPrefs(<Reader reading={READING} />);
    await userEvent.click(screen.getByRole("button", { name: "waits" }));
    expect(await screen.findByText("Não encontramos essa palavra.")).toBeInTheDocument();
  });

  it("says when the lookup fails", async () => {
    mockFetch({ "POST /api/lookup": () => ({ status: 500, json: {} }) });
    renderWithPrefs(<Reader reading={READING} />);
    await userEvent.click(screen.getByRole("button", { name: "end" }));
    expect(await screen.findByText("Não encontramos essa palavra.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Salvar/ })).not.toBeInTheDocument();
  });

  it("reads the whole text aloud and stops", async () => {
    const speech = installSpeech();
    renderWithPrefs(<Reader reading={READING} />);
    expect(screen.getByRole("link", { name: "Trocar voz" })).toHaveAttribute("href", "/perfil#voz");
    await userEvent.click(screen.getByRole("button", { name: "Ouvir texto" }));
    expect(speech.spoken[0].text).toContain("The Test. Maria's train");
    await userEvent.click(screen.getByRole("button", { name: "Parar" }));
    expect(speech.synthesis.cancel).toHaveBeenCalled();

    await userEvent.click(screen.getByRole("button", { name: "Ouvir texto" }));
    act(() => speech.spoken[1].onend?.());
    expect(screen.getByRole("button", { name: "Ouvir texto" })).toHaveAttribute("aria-pressed", "false");
  });

  it("explains when the browser cannot read aloud", () => {
    renderWithPrefs(<Reader reading={{ ...READING, questions: [], generated: true }} />);
    expect(screen.getByText("Este navegador não lê textos em voz alta.")).toBeInTheDocument();
    expect(screen.getByText("IA")).toBeInTheDocument();
    expect(screen.queryByText("Perguntas")).not.toBeInTheDocument();
  });

  it("checks the answers and lets the user try again", async () => {
    renderWithPrefs(<Reader reading={READING} />);
    const check = screen.getByRole("button", { name: "Conferir" });
    expect(check).toBeDisabled();
    await userEvent.click(screen.getByRole("radio", { name: "Yes" }));
    await userEvent.click(screen.getByRole("radio", { name: "Tom" }));
    await userEvent.click(check);
    expect(screen.getByText("Certo!")).toBeInTheDocument();
    expect(screen.getByText("Quase. A resposta é: Maria")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Você acertou 1 de 2.");

    await userEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(screen.getByRole("radio", { name: "Yes" })).not.toBeChecked();
  });
});

describe("GenerateReading", () => {
  it("asks the AI for a text and opens it", async () => {
    const fetch = mockFetch({ "POST /api/readings/generate": () => ({ status: 201, json: { id: "new-id" } }) });
    renderWithPrefs(<GenerateReading level="A2" />);
    expect(screen.getByRole("heading")).toHaveTextContent("Gerar uma leitura com IA · A2");
    await userEvent.selectOptions(screen.getByLabelText("Tipo"), "book");
    await userEvent.type(screen.getByLabelText("Tema (opcional)"), "space");
    await userEvent.click(screen.getByRole("button", { name: /Gerar$/ }));
    expect(router.push).toHaveBeenCalledWith("/leituras/new-id");
    expect(JSON.parse(fetch.mock.calls[0][1]!.body as string)).toEqual({ level: "A2", kind: "book", topic: "space" });
  });

  it("shows the AI error", async () => {
    mockFetch({ "POST /api/readings/generate": () => ({ status: 502, json: { error: "ai_failed" } }) });
    renderWithPrefs(<GenerateReading level="A2" />);
    await userEvent.click(screen.getByRole("button", { name: /Gerar$/ }));
    expect(await screen.findByText(/A IA não respondeu/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Gerar$/ })).toBeEnabled();
  });
});
