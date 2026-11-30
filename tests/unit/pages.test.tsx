import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AppLayout from "@/app/(app)/layout";
import HomePage from "@/app/(app)/page";
import ConversaPage from "@/app/(app)/conversa/page";
import ListeningPage from "@/app/(app)/listening/page";
import ProfilePage from "@/app/(app)/perfil/page";
import RootLayout, { metadata, viewport } from "@/app/layout";
import LoginPage from "@/app/login/page";
import OfflinePage from "@/app/offline/page";
import SetupPage from "@/app/setup/page";
import type { Profile } from "@/lib/prefs";
import { renderWithPrefs } from "../helpers";

const cookies = vi.hoisted(() => ({ current: {} as Record<string, string> }));
const session = vi.hoisted(() => ({
  current: {
    user: { id: "u1", email: "ana@example.com" },
    profile: { id: "u1", display_name: "Ana Maria", ui_lang: "pt", theme: "light", level: null } as Profile,
    name: "Ana",
    fullName: "Ana Maria",
  },
}));

vi.mock("next/headers", async () => {
  const { cookieStore } = await import("../helpers");
  return { cookies: async () => cookieStore(cookies.current) };
});
vi.mock("next/navigation", () => import("../mocks/next-navigation"));
vi.mock("next/font/google", () => ({
  Inter: () => ({ variable: "font-inter" }),
  Space_Grotesk: () => ({ variable: "font-display" }),
}));
vi.mock("@/lib/profile", () => ({ getSession: async () => session.current }));
const db = vi.hoisted(() => ({ tables: {} as Record<string, Record<string, unknown>[]> }));
vi.mock("@/lib/supabase/server", async () => {
  const { fakeSupabase } = await import("../mocks/query");
  return { createClient: async () => fakeSupabase(db.tables) };
});
vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({ from: () => ({ update: () => ({ eq: async () => ({ error: null }) }) }) }),
}));


beforeEach(() => {
  db.tables = {};
  cookies.current = {};
  session.current.profile.level = null;
});

describe("root layout", () => {
  it("renders the html element with the device language and theme", async () => {
    cookies.current = { "ld-lang": "en", "ld-theme": "dark" };
    const tree = await RootLayout({ children: <p>child</p> } as never);
    expect(tree.props.lang).toBe("en");
    expect(tree.props["data-theme"]).toBe("dark");
    expect(tree.props.className).toContain("font-inter");
  });

  it("defaults to Portuguese and the device theme", async () => {
    const tree = await RootLayout({ children: null } as never);
    expect(tree.props.lang).toBe("pt-BR");
    expect(tree.props["data-theme"]).toBeUndefined();
  });

  it("declares the PWA metadata", () => {
    expect(metadata.applicationName).toBe("Lingo Diary");
    expect(viewport.themeColor).toHaveLength(2);
  });
});

describe("public pages", () => {
  it("login page in English with the callback error", async () => {
    cookies.current = { "ld-lang": "en" };
    renderWithPrefs(await LoginPage({ searchParams: Promise.resolve({ error: "callback" }) } as never), { locale: "en" });
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Study English a little every day");
    expect(screen.getByRole("alert")).toHaveTextContent("expired");
  });

  it("login page without error", async () => {
    renderWithPrefs(await LoginPage({ searchParams: Promise.resolve({}) } as never));
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Estude inglês");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("setup page explains the missing keys", async () => {
    render(await SetupPage());
    expect(screen.getByRole("heading")).toHaveTextContent("Falta configurar o Supabase");
  });

  it("offline page offers to try again", async () => {
    render(await OfflinePage());
    expect(screen.getByRole("link", { name: "Tentar de novo" })).toHaveAttribute("href", "/");
  });
});

describe("signed-in pages", () => {
  it("app layout wraps the page with header and navigation", async () => {
    renderWithPrefs(await AppLayout({ children: <p>inside</p> }));
    expect(screen.getByText("inside")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Olá, Ana");
    expect(screen.getByRole("navigation")).toBeInTheDocument();
  });

  it("home asks for a level when there is none", async () => {
    renderWithPrefs(await HomePage());
    expect(screen.getByText("Comece escolhendo o seu nível")).toBeInTheDocument();
    expect(screen.getByText("Escolha seu nível")).toBeInTheDocument();
    // Diary and Reading are live; Listening and Conversation come in phase 3.
    expect(screen.getAllByText("Novo")).toHaveLength(2);
    expect(screen.getAllByText("Em breve")).toHaveLength(3);
    expect(screen.getByRole("link", { name: /Diário/ })).toHaveAttribute("href", "/diario");
    expect(screen.getByRole("link", { name: /Vocabulário/ })).toHaveTextContent("0 palavras");
  });

  it("home shows the chosen level", async () => {
    session.current.profile.level = "B1";
    cookies.current = { "ld-lang": "en" };
    db.tables = { vocabulary: [{ id: "w1" }] };
    renderWithPrefs(await HomePage(), { locale: "en" });
    expect(screen.getByText("B1")).toBeInTheDocument();
    expect(screen.getByText("Change level")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Vocabulary/ })).toHaveTextContent("1 word");
    expect(screen.queryByText("Start by choosing your level")).not.toBeInTheDocument();
  });

  it("profile page shows the account", async () => {
    renderWithPrefs(await ProfilePage());
    expect(screen.getByText("ana@example.com")).toBeInTheDocument();
    expect(screen.getByLabelText("Como quer ser chamado")).toHaveValue("Ana Maria");
  });

  it("profile page falls back to the full name", async () => {
    session.current.profile.display_name = null;
    renderWithPrefs(await ProfilePage());
    expect(screen.getByLabelText("Como quer ser chamado")).toHaveValue("Ana Maria");
    session.current.profile.display_name = "Ana Maria";
  });

  it.each([
    ["listening", ListeningPage, "Ouça e diga o que entendeu", "etapa 3"],
    ["conversa", ConversaPage, "Converse com a IA sobre um tema", "etapa 3"],
  ])("%s says it is coming soon", async (_n, Page, sub, phase) => {
    // The page returns the async ComingSoon server component: resolve it.
    const el = Page();
    render(await el.type(el.props));
    expect(screen.getByRole("heading")).toHaveTextContent("Estamos preparando esta parte");
    expect(screen.getByText(`${sub}.`)).toBeInTheDocument();
    expect(screen.getByText(new RegExp(phase))).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Voltar ao início" })).toHaveAttribute("href", "/");
  });
});
