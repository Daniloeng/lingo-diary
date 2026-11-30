import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { VocabularyList } from "@/app/(app)/vocabulario/VocabularyList";
import type { VocabularyItem } from "@/lib/types";
import { installSpeech, mockFetch } from "../fakes";
import { renderWithPrefs } from "../helpers";

vi.mock("next/navigation", () => import("../mocks/next-navigation"));

afterEach(() => {
  vi.unstubAllGlobals();
});

const word = (over: Partial<VocabularyItem>): VocabularyItem => ({
  id: "1",
  term: "commute",
  translation: "trajeto",
  meaning: null,
  ipa: null,
  example: null,
  source: "manual",
  created_at: "2026-11-30",
  ...over,
});

describe("VocabularyList", () => {
  it("says when there are no words", () => {
    renderWithPrefs(<VocabularyList initial={[]} />);
    expect(screen.getByText(/Nenhuma palavra salva ainda/)).toBeInTheDocument();
    expect(screen.getByText(/0 palavras/)).toBeInTheDocument();
  });

  it("adds a word by hand, putting it first and replacing an older copy", async () => {
    const fetch = mockFetch({
      "POST /api/vocabulary": (body) => ({ status: 201, json: word({ id: "1", ...(body as object), translation: "viagem" }) }),
    });
    renderWithPrefs(<VocabularyList initial={[word({ id: "1" }), word({ id: "2", term: "tree", translation: "árvore" })]} />);
    await userEvent.type(screen.getByLabelText("Palavra ou expressão"), "commute");
    await userEvent.type(screen.getByLabelText("Tradução"), "viagem");
    await userEvent.click(screen.getByRole("button", { name: /Adicionar$/ }));

    const items = await screen.findAllByRole("listitem");
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent("viagem");
    expect(screen.getByLabelText("Palavra ou expressão")).toHaveValue("");
    expect(JSON.parse(fetch.mock.calls[0][1]!.body as string)).toEqual({ term: "commute", translation: "viagem", source: "manual" });
  });

  it("shows an error when adding fails", async () => {
    mockFetch({ "POST /api/vocabulary": () => ({ status: 500, json: {} }) });
    renderWithPrefs(<VocabularyList initial={[]} />);
    await userEvent.type(screen.getByLabelText("Palavra ou expressão"), "x");
    await userEvent.click(screen.getByRole("button", { name: /Adicionar$/ }));
    expect(await screen.findByText("Algo deu errado. Tente de novo.")).toBeInTheDocument();
  });

  it("ignores a blank word", async () => {
    const fetch = mockFetch({});
    renderWithPrefs(<VocabularyList initial={[]} />);
    await userEvent.type(screen.getByLabelText("Palavra ou expressão"), "   ");
    await userEvent.click(screen.getByRole("button", { name: /Adicionar$/ }));
    expect(fetch).not.toHaveBeenCalled();
  });

  it("removes a word, and puts it back if the server fails", async () => {
    const fetch = mockFetch({
      "DELETE /api/vocabulary/1": () => ({ status: 204 }),
      "DELETE /api/vocabulary/2": () => ({ status: 500, json: {} }),
    });
    renderWithPrefs(
      <VocabularyList
        initial={[word({ id: "1" }), word({ id: "2", term: "lighthouse", ipa: "/x/", meaning: "A tower", example: "A lighthouse.", source: "reading" })]}
      />,
    );
    await userEvent.click(screen.getByRole("button", { name: "Remover: commute" }));
    expect(screen.queryByText("commute")).not.toBeInTheDocument();
    expect(fetch).toHaveBeenCalledTimes(1);

    const item = screen.getByRole("listitem");
    expect(within(item).getByText("“A lighthouse.”")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Remover: lighthouse" }));
    expect(await screen.findByText("lighthouse")).toBeInTheDocument();
    expect(screen.getByText("Algo deu errado. Tente de novo.")).toBeInTheDocument();
  });

  it("reads a word aloud", async () => {
    const speech = installSpeech();
    renderWithPrefs(<VocabularyList initial={[word({})]} />);
    await userEvent.click(screen.getByRole("button", { name: "Ouvir: commute" }));
    expect(speech.spoken[0].text).toBe("commute");
  });
});
