import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ConversationChat } from "@/app/(app)/conversa/ConversationChat";
import { installSpeech, mockFetch } from "../fakes";
import { renderWithPrefs, router } from "../helpers";

vi.mock("next/navigation", () => import("../mocks/next-navigation"));

afterEach(() => {
  vi.unstubAllGlobals();
});

const body = (fetch: ReturnType<typeof mockFetch>, call: number) => JSON.parse(fetch.mock.calls[call][1]!.body as string);

describe("ConversationChat", () => {
  it("starts on a topic, chats, reads aloud and finishes", async () => {
    const speech = installSpeech();
    let turn = 0;
    const fetch = mockFetch({
      "POST /api/conversation/reply": () => ({ json: { reply: turn++ === 0 ? "Where do you like to travel?" : "Nice! Why?" } }),
      "POST /api/conversation/finish": () => ({ status: 201, json: { id: "c1" } }),
    });
    renderWithPrefs(<ConversationChat />);
    await userEvent.click(screen.getByRole("button", { name: "Viagens" }));
    expect(await screen.findByText("Where do you like to travel?")).toBeInTheDocument();
    expect(body(fetch, 0)).toEqual({ topic: "Viagens", messages: [] });

    await userEvent.click(screen.getByRole("button", { name: "Ouvir: Where do you like to travel?" }));
    expect(speech.spoken[0].text).toBe("Where do you like to travel?");

    await userEvent.type(screen.getByLabelText("Escreva em inglês…"), "I like Portugal");
    await userEvent.click(screen.getByRole("button", { name: "Enviar" }));
    expect(await screen.findByText("Nice! Why?")).toBeInTheDocument();
    expect(body(fetch, 1).messages).toEqual([
      { role: "assistant", content: "Where do you like to travel?" },
      { role: "user", content: "I like Portugal" },
    ]);

    await userEvent.click(screen.getByRole("button", { name: "Terminar e ver correções" }));
    expect(router.push).toHaveBeenCalledWith("/conversa/c1");
    expect(body(fetch, 2).messages).toHaveLength(3);
  });

  it("starts on a topic the user writes", async () => {
    const fetch = mockFetch({ "POST /api/conversation/reply": () => ({ json: { reply: "Hello!" } }) });
    renderWithPrefs(<ConversationChat />);
    const start = screen.getByRole("button", { name: "Começar" });
    expect(start).toBeDisabled();
    await userEvent.type(screen.getByLabelText("Ou escreva outro tema"), "Cooking");
    await userEvent.click(start);
    expect(await screen.findByText("Hello!")).toBeInTheDocument();
    expect(screen.getByText("Cooking")).toBeInTheDocument();
    expect(body(fetch, 0).topic).toBe("Cooking");
  });

  it("shows why the conversation could not start", async () => {
    mockFetch({ "POST /api/conversation/reply": () => ({ status: 502, json: { error: "ai_failed" } }) });
    renderWithPrefs(<ConversationChat />);
    await userEvent.click(screen.getByRole("button", { name: "Comida" }));
    expect(await screen.findByText(/A IA não respondeu/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Comida" })).toBeEnabled();
  });

  it("keeps the message when the AI fails, and needs a message before finishing", async () => {
    let fail = false;
    mockFetch({
      "POST /api/conversation/reply": () => (fail ? { status: 502, json: { error: "ai_failed" } } : { json: { reply: "Hi!" } }),
      "POST /api/conversation/finish": () => ({ status: 500, json: {} }),
    });
    renderWithPrefs(<ConversationChat />);
    await userEvent.click(screen.getByRole("button", { name: "Esportes" }));
    await screen.findByText("Hi!");

    await userEvent.click(screen.getByRole("button", { name: "Terminar e ver correções" }));
    expect(screen.getByText("Mande pelo menos uma mensagem antes de terminar.")).toBeInTheDocument();

    fail = true;
    await userEvent.type(screen.getByLabelText("Escreva em inglês…"), "I love football");
    await userEvent.click(screen.getByRole("button", { name: "Enviar" }));
    expect(await screen.findByText(/A IA não respondeu/)).toBeInTheDocument();
    expect(screen.getByLabelText("Escreva em inglês…")).toHaveValue("I love football");
    expect(screen.queryByText("I love football", { selector: "span" })).not.toBeInTheDocument();

    fail = false;
    await userEvent.click(screen.getByRole("button", { name: "Enviar" }));
    expect(await screen.findByText("I love football", { selector: "span" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Terminar e ver correções" }));
    expect(await screen.findByText("Algo deu errado. Tente de novo.")).toBeInTheDocument();
    expect(router.push).not.toHaveBeenCalled();
  });

  it("dictates a message with the microphone", async () => {
    const speech = installSpeech();
    mockFetch({ "POST /api/conversation/reply": () => ({ json: { reply: "Hi!" } }) });
    renderWithPrefs(<ConversationChat />);
    await userEvent.click(screen.getByRole("button", { name: "Trabalho" }));
    await screen.findByText("Hi!");
    await userEvent.click(screen.getByRole("button", { name: "Falar" }));
    act(() => speech.recognitions[0].say("I work"));
    act(() => speech.recognitions[0].say("from home"));
    expect(screen.getByLabelText("Escreva em inglês…")).toHaveValue("I work from home");
    act(() => speech.recognitions[0].onerror?.({ error: "network" }));
    expect(screen.getByText("Não foi possível usar o microfone.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Parar" }));
    expect(screen.getByRole("button", { name: "Falar" })).toBeInTheDocument();
  });
});
