import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import FlashcardsPage from "@/app/(app)/flashcards/page";
import PlacementPage from "@/app/(app)/nivelamento/page";
import ProgressPage from "@/app/(app)/progresso/page";
import { dayKey } from "@/lib/progress";
import { renderWithPrefs } from "../helpers";

const cookies = vi.hoisted(() => ({ current: {} as Record<string, string> }));
const db = vi.hoisted(() => ({ tables: {} as Record<string, Record<string, unknown>[]> }));

vi.mock("next/headers", async () => {
  const { cookieStore } = await import("../helpers");
  return { cookies: async () => cookieStore(cookies.current) };
});
vi.mock("next/navigation", () => import("../mocks/next-navigation"));
vi.mock("@/lib/profile", () => ({ getSession: async () => ({ user: { id: "u1" }, profile: { level: "B2" } }) }));
vi.mock("@/lib/supabase/server", async () => {
  const { fakeSupabase } = await import("../mocks/query");
  return { createClient: async () => fakeSupabase(db.tables) };
});

beforeEach(() => {
  cookies.current = {};
  db.tables = {};
});

describe("flashcards page", () => {
  it("shows the cards that are due", async () => {
    db.tables.vocabulary = [
      { id: "1", term: "later", due_at: "2999-01-01T00:00:00Z" },
      { id: "2", term: "now", translation: "agora", due_at: "2020-01-01T00:00:00Z" },
    ];
    renderWithPrefs(await FlashcardsPage());
    expect(screen.getByText("now")).toBeInTheDocument();
    expect(screen.queryByText("later")).not.toBeInTheDocument();
  });

  it("explains how to get cards when there are none", async () => {
    renderWithPrefs(await FlashcardsPage());
    expect(screen.getByText(/Salve palavras/)).toBeInTheDocument();
  });
});

describe("progress page", () => {
  it("shows the streak, today's goal, the week and the totals", async () => {
    cookies.current = { "ld-tz": encodeURIComponent("America/Sao_Paulo") };
    const today = dayKey(new Date(), "America/Sao_Paulo");
    db.tables.profiles = [{ id: "u1", daily_goal: 1 }];
    db.tables.study_log = [{ day: today }, { day: today }];
    db.tables.vocabulary = [{ id: "a" }, { id: "b" }];
    db.tables.diary_entries = [{ id: "d" }];
    db.tables.listening_attempts = [{ score: 80 }, { score: 60 }, { score: null }];
    db.tables.conversations = [];
    renderWithPrefs(await ProgressPage());
    expect(screen.getByText("1 dia")).toBeInTheDocument();
    expect(screen.getByText("2/1")).toBeInTheDocument();
    expect(screen.getByText("Meta de hoje cumprida!")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "1 atividade" })).toHaveAttribute("aria-pressed", "true");
    const totals = screen.getByRole("region", { name: "Totais" });
    expect(totals).toHaveTextContent("Palavras salvas2");
    expect(totals).toHaveTextContent("Média no listening70%");
    expect(totals).toHaveTextContent("Exercícios de listening3");
    expect(screen.getAllByRole("listitem")).toHaveLength(7);
  });

  it("works for a new account with the default goal", async () => {
    cookies.current = { "ld-tz": "Not/AZone" };
    renderWithPrefs(await ProgressPage());
    expect(screen.getByText("0 dias")).toBeInTheDocument();
    expect(screen.getByText("0 de 3 atividades")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Totais" })).toHaveTextContent("Média no listening—");
  });
});

describe("placement page", () => {
  it("shows the current level and the start button", async () => {
    renderWithPrefs(await PlacementPage());
    expect(screen.getByText("B2")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Fazer o teste" })).toBeInTheDocument();
  });
});
