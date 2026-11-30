import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ConversationSummaryPage from "@/app/(app)/conversa/[id]/page";
import ConversationPage from "@/app/(app)/conversa/page";
import ListeningPage from "@/app/(app)/listening/page";
import type { Profile } from "@/lib/prefs";
import { renderWithPrefs } from "../helpers";

const cookies = vi.hoisted(() => ({ current: {} as Record<string, string> }));
const db = vi.hoisted(() => ({ tables: {} as Record<string, Record<string, unknown>[]> }));
const profile = vi.hoisted(() => ({ current: { level: null } as Partial<Profile> }));

vi.mock("next/headers", async () => {
  const { cookieStore } = await import("../helpers");
  return { cookies: async () => cookieStore(cookies.current) };
});
vi.mock("next/navigation", async () => ({
  ...(await import("../mocks/next-navigation")),
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));
vi.mock("@/lib/profile", () => ({ getSession: async () => ({ profile: profile.current }) }));
vi.mock("@/lib/supabase/server", async () => {
  const { fakeSupabase } = await import("../mocks/query");
  return { createClient: async () => fakeSupabase(db.tables) };
});

const UUID = "0b9c1a1e-1111-4222-8333-444455556666";

beforeEach(() => {
  cookies.current = {};
  db.tables = {};
  profile.current = { level: null };
  vi.stubEnv("GEMINI_API_KEY", "");
  vi.stubEnv("GROQ_API_KEY", "");
});

describe("listening page", () => {
  it("starts with dictation at the profile level", async () => {
    profile.current = { level: "C1" };
    renderWithPrefs(await ListeningPage({ searchParams: Promise.resolve({}) }));
    expect(screen.getByRole("link", { name: "C1" })).toHaveAttribute("aria-current", "true");
    expect(screen.getByRole("link", { name: "Ditado" })).toHaveAttribute("aria-current", "true");
    expect(screen.getByRole("link", { name: "Compreensão" })).toHaveAttribute("href", "/listening?nivel=C1&modo=compreensao");
    expect(screen.getByText("Frase 1 de 6")).toBeInTheDocument();
  });

  it("opens comprehension at the level in the address", async () => {
    renderWithPrefs(await ListeningPage({ searchParams: Promise.resolve({ nivel: "A2", modo: "compreensao" }) }));
    expect(screen.getByText("Áudio 1 de 2")).toBeInTheDocument();
    expect(screen.getByText("A Voice Message")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "B2" })).toHaveAttribute("href", "/listening?nivel=B2&modo=compreensao");
  });
});

describe("conversation page", () => {
  it("explains that the AI is needed and lists past conversations", async () => {
    db.tables.conversations = [{ id: UUID, topic: "Travel", level: "B1", created_at: "2026-11-30T10:00:00Z" }];
    renderWithPrefs(await ConversationPage());
    expect(screen.getByText("A IA ainda não foi configurada neste app.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Travel/ })).toHaveAttribute("href", `/conversa/${UUID}`);
    expect(screen.getByRole("link", { name: /Travel/ })).toHaveTextContent("B1");
  });

  it("offers topics when the AI is there", async () => {
    vi.stubEnv("GEMINI_API_KEY", "key");
    db.tables.conversations = [{ id: UUID, topic: "Food", level: null, created_at: "2026-11-30T10:00:00Z" }];
    renderWithPrefs(await ConversationPage());
    expect(screen.getByRole("button", { name: "Viagens" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Food/ })).not.toHaveTextContent("·");
  });

  it("says when there are no past conversations", async () => {
    renderWithPrefs(await ConversationPage());
    expect(screen.getByText(/Suas conversas terminadas aparecem aqui/)).toBeInTheDocument();
  });
});

describe("conversation summary page", () => {
  const conversation = {
    id: UUID,
    topic: "Travel",
    level: "B1",
    created_at: "2026-11-30T10:00:00Z",
    messages: [
      { role: "assistant", content: "Where did you go?" },
      { role: "user", content: "I go to Lisbon." },
    ],
    summary: {
      summary: "Boa conversa.",
      corrections: [{ original: "I go", fixed: "I went", explanation: "Passado." }],
      newWords: [{ term: "trip", translation: "viagem" }],
    },
  };

  it("shows the summary, corrections, new words and the transcript", async () => {
    db.tables.conversations = [conversation];
    renderWithPrefs(await ConversationSummaryPage({ params: Promise.resolve({ id: UUID }) }));
    expect(screen.getByRole("heading", { name: "Travel" })).toBeInTheDocument();
    expect(screen.getByText("Boa conversa.")).toBeInTheDocument();
    expect(screen.getByText("Passado.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Salvar: trip" })).toBeInTheDocument();
    expect(screen.getByText("I go to Lisbon.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Nova conversa" })).toHaveAttribute("href", "/conversa");
  });

  it("praises a conversation without mistakes", async () => {
    db.tables.conversations = [{ ...conversation, level: null, summary: { summary: "", corrections: [], newWords: [] } }];
    renderWithPrefs(await ConversationSummaryPage({ params: Promise.resolve({ id: UUID }) }));
    expect(screen.getByText("Nenhum erro encontrado. Muito bem!")).toBeInTheDocument();
    expect(screen.queryByText("Palavras para aprender")).not.toBeInTheDocument();
  });

  it.each(["nope", UUID])("is not found for %s", async (id) => {
    await expect(ConversationSummaryPage({ params: Promise.resolve({ id }) })).rejects.toThrow("NEXT_NOT_FOUND");
  });
});
