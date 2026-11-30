import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ListeningPractice } from "@/app/(app)/listening/ListeningPractice";
import { comprehensionFor, dictationFor, findListeningItem } from "@/content/listening";
import { checkDictation, normalizeWords } from "@/lib/listening";
import { LEVELS } from "@/lib/prefs";
import { installSpeech, mockFetch } from "../fakes";
import { renderWithPrefs } from "../helpers";

vi.mock("next/navigation", () => import("../mocks/next-navigation"));

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("listening content", () => {
  it("has dictation and comprehension for every level, with unique ids", () => {
    const ids = LEVELS.flatMap((l) => [...dictationFor(l), ...comprehensionFor(l)].map((i) => i.id));
    expect(new Set(ids).size).toBe(ids.length);
    for (const l of LEVELS) {
      expect(dictationFor(l)).toHaveLength(6);
      expect(comprehensionFor(l)).toHaveLength(2);
    }
  });

  it("finds an item and its mode", () => {
    expect(findListeningItem("d-b2-3")).toMatchObject({ level: "B2", mode: "dictation" });
    expect(findListeningItem("c-c2-2")).toMatchObject({ level: "C2", mode: "comprehension", title: "Preserving Languages" });
    expect(findListeningItem("x")).toBeNull();
  });
});

describe("checkDictation", () => {
  it("ignores case, punctuation and curly apostrophes", () => {
    expect(normalizeWords("Where’s the BUS-stop?! 'ok'")).toEqual(["where's", "the", "bus-stop", "ok"]);
    expect(checkDictation("We eat lunch at one o'clock.", "we eat lunch at one o’clock")).toMatchObject({ score: 100, extra: [] });
  });

  it("accepts contractions written out, and the other way round", () => {
    expect(normalizeWords("I've can't won't they're we'll I'd I'm cannot it's")).toEqual(
      "i have can not will not they are we will i would i am can not it's".split(" "),
    );
    expect(checkDictation("I've been there.", "I have been there").score).toBe(100);
    expect(checkDictation("I have been there.", "i've been there").score).toBe(100);
    const half = checkDictation("I've been there.", "I been there");
    expect(half.words[0]).toEqual({ text: "I've", ok: false });
    expect(half.score).toBe(75);
  });

  it("marks missed words and counts extra ones", () => {
    const r = checkDictation("The coffee is very hot.", "the coffee is so hot");
    expect(r.words.map((w) => w.ok)).toEqual([true, true, true, false, true]);
    expect(r.extra).toEqual(["so"]);
    expect(r.score).toBe(Math.round((4 / 5.5) * 100));
  });

  it("gives zero for an empty original and handles empty answers", () => {
    expect(checkDictation("", "hello").score).toBe(0);
    expect(checkDictation("Hi there.", "").words.every((w) => !w.ok)).toBe(true);
  });
});

describe("ListeningPractice", () => {
  const items = dictationFor("A1").slice(0, 2);

  it("plays the sentence, checks the answer and moves on", async () => {
    const speech = installSpeech();
    const fetch = mockFetch({
      "POST /api/listening/check": () => ({
        json: {
          transcript: items[0].text,
          score: 80,
          dictation: {
            words: [
              { text: "I", ok: true },
              { text: "have", ok: true },
              { text: "a", ok: true },
              { text: "small", ok: false },
              { text: "dog.", ok: true },
            ],
            extra: ["big"],
            score: 80,
          },
        },
      }),
    });
    renderWithPrefs(<ListeningPractice mode="dictation" items={items} />);
    expect(screen.getByText("Frase 1 de 2")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Ouvir" }));
    expect(speech.spoken[0]).toMatchObject({ text: "I have a small dog.", rate: 0.95 });
    await userEvent.click(screen.getByRole("button", { name: "Devagar" }));
    expect(speech.spoken[1].rate).toBe(0.6);

    const check = screen.getByRole("button", { name: "Conferir" });
    expect(check).toBeDisabled();
    await userEvent.type(screen.getByLabelText("Sua resposta"), "I have a big dog");
    await userEvent.click(check);
    expect(await screen.findByText("80% de acerto")).toBeInTheDocument();
    expect(screen.getByText("small").tagName).toBe("DEL");
    expect(screen.getByText("big")).toBeInTheDocument();
    expect(JSON.parse(fetch.mock.calls[0][1]!.body as string)).toEqual({ itemId: "d-a1-1", answer: "I have a big dog" });

    await userEvent.click(screen.getByRole("button", { name: "Próximo" }));
    expect(screen.getByText("Frase 2 de 2")).toBeInTheDocument();
    expect(screen.getByLabelText("Sua resposta")).toHaveValue("");
    await userEvent.type(screen.getByLabelText("Sua resposta"), "x");
    await userEvent.click(screen.getByRole("button", { name: "Conferir" }));
    await userEvent.click(await screen.findByRole("button", { name: "Próximo" }));
    expect(screen.getByText("Frase 1 de 2")).toBeInTheDocument();
  });

  it("shows the AI feedback and the transcript for comprehension", async () => {
    installSpeech();
    mockFetch({
      "POST /api/listening/check": () => ({
        json: { transcript: "Hello, my name is Paula.", score: 70, feedback: { score: 70, feedback: "Bom trabalho.", missed: ["the café"] } },
      }),
    });
    renderWithPrefs(<ListeningPractice mode="comprehension" items={comprehensionFor("A1")} />);
    expect(screen.getByText("Áudio 1 de 2")).toBeInTheDocument();
    expect(screen.getByText("At the Market")).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Sua resposta"), "Ela vai ao mercado");
    await userEvent.click(screen.getByRole("button", { name: "Conferir" }));
    expect(await screen.findByText("Bom trabalho.")).toBeInTheDocument();
    expect(screen.getByText("the café")).toBeInTheDocument();
    expect(screen.getByText("Hello, my name is Paula.")).toBeInTheDocument();
  });

  it.each([
    ["ai_unavailable", "Sem IA configurada não há nota. Compare com o texto abaixo."],
    ["ai_failed", "A IA não respondeu agora. Tente de novo em instantes."],
  ])("explains %s and still shows the transcript", async (error, message) => {
    mockFetch({ "POST /api/listening/check": () => ({ json: { transcript: "Text.", score: null, feedback: null, error } }) });
    renderWithPrefs(<ListeningPractice mode="comprehension" items={comprehensionFor("A1")} />);
    expect(screen.getByText("Este navegador não lê textos em voz alta.")).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Sua resposta"), "x");
    await userEvent.click(screen.getByRole("button", { name: "Conferir" }));
    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(screen.getByText("Text.")).toBeInTheDocument();
    expect(screen.queryByText(/% de acerto/)).not.toBeInTheDocument();
  });

  it("shows an error when the check fails", async () => {
    mockFetch({ "POST /api/listening/check": () => ({ status: 500, json: {} }) });
    renderWithPrefs(<ListeningPractice mode="dictation" items={items} />);
    await userEvent.type(screen.getByLabelText("Sua resposta"), "x");
    await userEvent.click(screen.getByRole("button", { name: "Conferir" }));
    expect(await screen.findByText("Algo deu errado. Tente de novo.")).toBeInTheDocument();
  });
});
