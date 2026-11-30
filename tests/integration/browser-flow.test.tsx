// The real browser Supabase client, in jsdom, against the in-memory fake:
// sign up, sign in, then save preferences and level to the account.
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { ProfileForm } from "@/app/(app)/perfil/ProfileForm";
import { LoginForm } from "@/app/login/LoginForm";
import { PrefsProvider, ProfileSync } from "@/components/PrefsProvider";
import type { Profile } from "@/lib/prefs";
import { createMockSupabase, TEST_PASSWORD } from "../mocks/supabase-mock.mjs";
import { renderWithPrefs, router } from "../helpers";

vi.mock("next/navigation", () => import("../mocks/next-navigation"));

const mock = createMockSupabase();

beforeAll(async () => {
  await mock.listen(54399);
});
afterAll(() => mock.close());
beforeEach(() => mock.reset());

describe("sign-up and sign-in", () => {
  it("creates the account with this device's language and theme", async () => {
    renderWithPrefs(<LoginForm callbackFailed={false} />, { locale: "en", theme: "dark" });
    await userEvent.click(screen.getByRole("button", { name: "Sign up" }));
    await userEvent.type(screen.getByLabelText("Name"), "Ana");
    await userEvent.type(screen.getByLabelText("Email"), "ana@example.com");
    await userEvent.type(screen.getByLabelText("Password"), TEST_PASSWORD);
    await userEvent.click(screen.getByRole("button", { name: "Sign up" }));

    expect(await screen.findByRole("status")).toHaveTextContent("confirmation link");
    const [profile] = mock.state.profiles.values();
    expect(profile).toMatchObject({ display_name: "Ana", ui_lang: "en", theme: "dark" });
  });

  it("signs in and stores the session in a cookie", async () => {
    mock.addUser({ email: "ana@example.com" });
    renderWithPrefs(<LoginForm callbackFailed={false} />);
    await userEvent.type(screen.getByLabelText("E-mail"), "ana@example.com");
    await userEvent.type(screen.getByLabelText("Senha"), TEST_PASSWORD);
    await userEvent.click(screen.getByRole("button", { name: "Entrar" }));

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/"));
    expect(document.cookie).toContain("sb-127-auth-token");
  });

  it("rejects a wrong password", async () => {
    mock.addUser({ email: "ana@example.com" });
    renderWithPrefs(<LoginForm callbackFailed={false} />);
    await userEvent.type(screen.getByLabelText("E-mail"), "ana@example.com");
    await userEvent.type(screen.getByLabelText("Senha"), "not-the-password");
    await userEvent.click(screen.getByRole("button", { name: "Entrar" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível entrar");
  });
});

describe("profile saved to the account", () => {
  it("saves level, name, language and theme for the signed-in user only", async () => {
    const user = mock.addUser({ email: "ana@example.com", fullName: "Ana" });
    const other = mock.addUser({ email: "bia@example.com", fullName: "Bia" });

    // Sign in with the real browser client first.
    renderWithPrefs(<LoginForm callbackFailed={false} />);
    await userEvent.type(screen.getByLabelText("E-mail"), "ana@example.com");
    await userEvent.type(screen.getByLabelText("Senha"), TEST_PASSWORD);
    await userEvent.click(screen.getByRole("button", { name: "Entrar" }));
    await waitFor(() => expect(router.replace).toHaveBeenCalled());
    document.body.innerHTML = "";

    render(
      <PrefsProvider initialLocale="pt" initialTheme="light">
        <ProfileSync profile={{ ...mock.state.profiles.get(user.id) } as unknown as Profile} />
        <ProfileForm email="ana@example.com" initialName="Ana" initialLevel={null} />
      </PrefsProvider>,
    );
    // A new account takes this device's choices.
    await waitFor(() => expect(mock.state.profiles.get(user.id)).toMatchObject({ ui_lang: "pt", theme: "light" }));

    await userEvent.click(screen.getByRole("button", { name: "B2" }));
    await waitFor(() => expect(mock.state.profiles.get(user.id)!.level).toBe("B2"));

    await userEvent.click(screen.getByRole("button", { name: "Escuro" }));
    await userEvent.click(screen.getByRole("button", { name: "English" }));
    await waitFor(() => expect(mock.state.profiles.get(user.id)).toMatchObject({ theme: "dark", ui_lang: "en" }));

    const input = screen.getByLabelText("What should we call you");
    await userEvent.clear(input);
    await userEvent.type(input, "Aninha");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(mock.state.profiles.get(user.id)!.display_name).toBe("Aninha"));

    // The other account was not touched.
    expect(mock.state.profiles.get(other.id)).toMatchObject({ display_name: "Bia", level: null, theme: null });
    await act(async () => {});
  });
});
