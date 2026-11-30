import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { LoginForm } from "@/app/login/LoginForm";
import { renderWithPrefs, router } from "../helpers";


const auth = {
  signInWithPassword: vi.fn(),
  signUp: vi.fn(),
  signInWithOAuth: vi.fn(),
};
const update = vi.fn();
const eq = vi.fn();

vi.mock("next/navigation", () => import("../mocks/next-navigation"));
vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({ auth, from: () => ({ update: (f: unknown) => (update(f), { eq }) }) }),
}));

beforeEach(() => {
  eq.mockResolvedValue({ error: null });
});

async function fill(fields: Record<string, string>) {
  for (const [label, value] of Object.entries(fields)) {
    await userEvent.type(screen.getByLabelText(label), value);
  }
}

describe("LoginForm", () => {
  it("signs in with e-mail and password", async () => {
    auth.signInWithPassword.mockResolvedValue({ error: null });
    renderWithPrefs(<LoginForm callbackFailed={false} />);
    await fill({ "E-mail": " ana@example.com ", Senha: "secret123" });
    await userEvent.click(screen.getByRole("button", { name: "Entrar" }));
    expect(auth.signInWithPassword).toHaveBeenCalledWith({ email: "ana@example.com", password: "secret123" });
    expect(router.replace).toHaveBeenCalledWith("/");
    expect(router.refresh).toHaveBeenCalled();
  });

  it("shows an error for a wrong password", async () => {
    auth.signInWithPassword.mockResolvedValue({ error: { message: "Invalid" } });
    renderWithPrefs(<LoginForm callbackFailed={false} />);
    await fill({ "E-mail": "ana@example.com", Senha: "wrongpass" });
    await userEvent.click(screen.getByRole("button", { name: "Entrar" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível entrar");
    expect(screen.getByRole("button", { name: "Entrar" })).toBeEnabled();
    expect(router.replace).not.toHaveBeenCalled();
  });

  it("shows the expired link message", () => {
    renderWithPrefs(<LoginForm callbackFailed />);
    expect(screen.getByRole("alert")).toHaveTextContent("expirou");
  });

  it("creates an account and asks to confirm the e-mail", async () => {
    auth.signUp.mockResolvedValue({ data: { session: null }, error: null });
    renderWithPrefs(<LoginForm callbackFailed={false} />, { locale: "en", theme: "dark" });
    await userEvent.click(screen.getByRole("button", { name: "Sign up" }));
    expect(screen.getByRole("button", { name: "Sign in" })).toBeInTheDocument();
    await fill({ Name: "Ana", Email: "ana@example.com", Password: "secret123" });
    await userEvent.click(screen.getByRole("button", { name: "Sign up" }));
    expect(auth.signUp).toHaveBeenCalledWith({
      email: "ana@example.com",
      password: "secret123",
      options: {
        emailRedirectTo: "http://localhost:3000/auth/callback",
        data: { full_name: "Ana", ui_lang: "en", theme: "dark" },
      },
    });
    expect(await screen.findByRole("status")).toHaveTextContent("confirmation link");
  });

  it("goes straight in when e-mail confirmation is off", async () => {
    auth.signUp.mockResolvedValue({ data: { session: {} }, error: null });
    renderWithPrefs(<LoginForm callbackFailed={false} />);
    await userEvent.click(screen.getByRole("button", { name: "Criar conta" }));
    await fill({ Nome: "Ana", "E-mail": "ana@example.com", Senha: "secret123" });
    await userEvent.click(screen.getAllByRole("button", { name: "Criar conta" })[0]);
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/"));
  });

  it("shows the sign-up error", async () => {
    auth.signUp.mockResolvedValue({ data: {}, error: { message: "User already registered" } });
    renderWithPrefs(<LoginForm callbackFailed={false} />);
    await userEvent.click(screen.getByRole("button", { name: "Criar conta" }));
    await fill({ Nome: "Ana", "E-mail": "ana@example.com", Senha: "secret123" });
    await userEvent.click(screen.getAllByRole("button", { name: "Criar conta" })[0]);
    expect(await screen.findByRole("alert")).toHaveTextContent("User already registered");
  });

  it("starts Google sign-in", async () => {
    auth.signInWithOAuth.mockResolvedValue({ error: null });
    renderWithPrefs(<LoginForm callbackFailed={false} />);
    await userEvent.click(screen.getByRole("button", { name: "Continuar com Google" }));
    expect(auth.signInWithOAuth).toHaveBeenCalledWith({
      provider: "google",
      options: { redirectTo: "http://localhost:3000/auth/callback" },
    });
    expect(screen.getByRole("button", { name: "Continuar com Google" })).toBeDisabled();
  });

  it("shows a Google sign-in error", async () => {
    auth.signInWithOAuth.mockResolvedValue({ error: { message: "provider disabled" } });
    renderWithPrefs(<LoginForm callbackFailed={false} />);
    await userEvent.click(screen.getByRole("button", { name: "Continuar com Google" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("provider disabled");
    expect(screen.getByRole("button", { name: "Continuar com Google" })).toBeEnabled();
  });
});
