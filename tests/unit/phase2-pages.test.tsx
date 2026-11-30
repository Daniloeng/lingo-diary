import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import DiaryPage from "@/app/(app)/diario/page";
import ReadingPage from "@/app/(app)/leituras/[id]/page";
import ReadingsPage from "@/app/(app)/leituras/page";
import VocabularyPage from "@/app/(app)/vocabulario/page";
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

describe("diary page", () => {
  it("opens the page of the date in the address and lists the others", async () => {
    db.tables.diary_entries = [
      { id: "1", entry_date: "2026-11-28", content: "Old page", feedback: null },
      { id: "2", entry_date: "2026-11-29", content: "Yesterday I went out.", feedback: { corrected: "", corrections: [], newWords: [] } },
    ];
    renderWithPrefs(await DiaryPage({ searchParams: Promise.resolve({ data: "2026-11-29" }) }));
    expect(screen.getByRole("textbox")).toHaveValue("Yesterday I went out.");
    expect(screen.getByRole("link", { name: "Hoje" })).toHaveAttribute("href", "/diario");
    expect(screen.getByRole("link", { name: /Old page/ })).toHaveAttribute("href", "/diario?data=2026-11-28");
    expect(screen.getByText("Correção da IA")).toBeInTheDocument();
  });

  it("ignores a bad date and opens today", async () => {
    renderWithPrefs(await DiaryPage({ searchParams: Promise.resolve({ data: "ontem" }) }));
    expect(screen.getByRole("heading", { name: "Hoje" })).toBeInTheDocument();
    expect(screen.getByText("Suas páginas salvas aparecem aqui.")).toBeInTheDocument();
  });
});

describe("readings list", () => {
  it("uses the profile level and lists the library and the user's AI texts", async () => {
    profile.current = { level: "A1" };
    db.tables.readings = [
      { id: UUID, level: "A1", kind: "text", title: "My AI Story", body: "One two three.", created_at: "2026-11-30" },
      { id: "x", level: "B2", kind: "text", title: "Other level", body: "x", created_at: "2026-11-30" },
    ];
    renderWithPrefs(await ReadingsPage({ searchParams: Promise.resolve({}) }));
    expect(screen.getByRole("link", { name: "A1" })).toHaveAttribute("aria-current", "true");
    expect(screen.getByRole("link", { name: /My AI Story/ })).toHaveAttribute("href", `/leituras/${UUID}`);
    expect(screen.getByRole("link", { name: /My Morning/ })).toHaveTextContent("A1 · Textos · 1 min");
    expect(screen.queryByText("Other level")).not.toBeInTheDocument();
    // No AI key: no generator.
    expect(screen.queryByRole("form", { name: /Gerar/ })).not.toBeInTheDocument();
  });

  it("filters by level and kind from the address and offers the AI generator", async () => {
    vi.stubEnv("GEMINI_API_KEY", "key");
    renderWithPrefs(await ReadingsPage({ searchParams: Promise.resolve({ nivel: "B1", tipo: "book" }) }));
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    expect(screen.getByRole("link", { name: /Chapter 1/ })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Livros" })).toHaveAttribute("aria-current", "true");
    expect(screen.getByRole("link", { name: "Todos" })).toHaveAttribute("href", "/leituras?nivel=B1");
    expect(screen.getByRole("link", { name: "C2" })).toHaveAttribute("href", "/leituras?nivel=C2&tipo=book");
    expect(screen.getByRole("form", { name: /Gerar uma leitura com IA/ })).toBeInTheDocument();
  });

  it("says when there is nothing to read", async () => {
    renderWithPrefs(await ReadingsPage({ searchParams: Promise.resolve({ nivel: "A1", tipo: "book" }) }));
    expect(screen.getByText("Nenhuma leitura deste tipo neste nível ainda.")).toBeInTheDocument();
  });
});

describe("reading page", () => {
  it("opens a library text", async () => {
    renderWithPrefs(await ReadingPage({ params: Promise.resolve({ id: "a1-my-morning" }) }));
    expect(screen.getByRole("heading", { name: "My Morning" })).toBeInTheDocument();
    expect(screen.getByRole("group", { name: /What time does Lucas get up/ })).toBeInTheDocument();
  });

  it("opens the user's AI text", async () => {
    db.tables.readings = [{ id: UUID, level: "B1", kind: "article", title: "Mine", body: "Hello world.", questions: [] }];
    renderWithPrefs(await ReadingPage({ params: Promise.resolve({ id: UUID }) }));
    expect(screen.getByRole("heading", { name: "Mine" })).toBeInTheDocument();
    expect(screen.getByText("IA")).toBeInTheDocument();
  });

  it.each(["not-a-text", UUID])("is not found for %s", async (id) => {
    await expect(ReadingPage({ params: Promise.resolve({ id }) })).rejects.toThrow("NEXT_NOT_FOUND");
  });
});

describe("vocabulary page", () => {
  it("lists the saved words", async () => {
    db.tables.vocabulary = [
      { id: "1", term: "commute", translation: "trajeto", meaning: null, ipa: null, example: null, source: "diary", created_at: "2026-11-29" },
      { id: "2", term: "lighthouse", translation: "farol", meaning: "A tower with a light", ipa: "/ˈlaɪt.haʊs/", example: "He lived in a lighthouse.", source: "reading", created_at: "2026-11-30" },
    ];
    renderWithPrefs(await VocabularyPage());
    const items = screen.getAllByRole("listitem");
    expect(items[0]).toHaveTextContent("lighthouse");
    expect(items[0]).toHaveTextContent("Leitura");
    expect(items[1]).toHaveTextContent("Diário");
    expect(screen.getByText(/2 palavras/)).toBeInTheDocument();
  });
});
