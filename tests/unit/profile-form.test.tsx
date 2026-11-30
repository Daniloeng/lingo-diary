import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ProfileForm } from "@/app/(app)/perfil/ProfileForm";
import { PrefsProvider, ProfileSync } from "@/components/PrefsProvider";
import { router } from "../helpers";

const update = vi.fn();
const eq = vi.fn();

vi.mock("next/navigation", () => import("../mocks/next-navigation"));
vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({ from: () => ({ update: (f: unknown) => (update(f), { eq }) }) }),
}));

async function renderForm(props: Partial<React.ComponentProps<typeof ProfileForm>> = {}) {
  render(
    <PrefsProvider initialLocale="pt" initialTheme="light">
      <ProfileSync profile={{ id: "u1", display_name: "Ana", ui_lang: "pt", theme: "light", level: null }} />
      <ProfileForm email="ana@example.com" initialName="Ana" initialLevel={null} {...props} />
    </PrefsProvider>,
  );
  await act(async () => {});
}

beforeEach(() => {
  eq.mockResolvedValue({ error: null });
});

describe("ProfileForm", () => {
  it("shows the account", async () => {
    await renderForm();
    expect(screen.getByText("ana@example.com")).toBeInTheDocument();
    expect(screen.getByText("A")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Salvar" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Sair" }).closest("form")).toHaveAttribute("action", "/auth/signout");
  });

  it("uses the e-mail when there is no name", async () => {
    await renderForm({ initialName: "" });
    expect(screen.getAllByText("ana@example.com")).toHaveLength(2);
  });

  it("saves the level", async () => {
    await renderForm({ initialLevel: "A1" });
    expect(screen.getByRole("button", { name: "A1" })).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(screen.getByRole("button", { name: "B2" }));
    expect(update).toHaveBeenCalledWith({ level: "B2" });
    expect(screen.getByRole("button", { name: "B2" })).toHaveAttribute("aria-pressed", "true");
    expect(router.refresh).toHaveBeenCalled();
  });

  it("goes back to the old level if saving fails", async () => {
    eq.mockResolvedValue({ error: { message: "offline" } });
    await renderForm({ initialLevel: "A1" });
    await userEvent.click(screen.getByRole("button", { name: "C1" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível salvar");
    expect(screen.getByRole("button", { name: "A1" })).toHaveAttribute("aria-pressed", "true");
  });

  it("saves the name", async () => {
    await renderForm();
    const input = screen.getByLabelText("Como quer ser chamado");
    await userEvent.clear(input);
    await userEvent.type(input, "  Aninha ");
    await userEvent.click(screen.getByRole("button", { name: "Salvar" }));
    expect(update).toHaveBeenCalledWith({ display_name: "Aninha" });
    expect(await screen.findByRole("button", { name: "Salvo" })).toBeInTheDocument();
    expect(screen.getByText("Aninha")).toBeInTheDocument();
  });

  it("clears the name and reports a failure", async () => {
    eq.mockResolvedValue({ error: { message: "x" } });
    await renderForm();
    await userEvent.clear(screen.getByLabelText("Como quer ser chamado"));
    await userEvent.click(screen.getByRole("button", { name: "Salvar" }));
    expect(update).toHaveBeenCalledWith({ display_name: null });
    expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível salvar");
  });

  it("changes language and theme", async () => {
    await renderForm();
    await userEvent.click(screen.getByRole("button", { name: "English" }));
    expect(update).toHaveBeenCalledWith({ ui_lang: "en" });
    await userEvent.click(screen.getByRole("button", { name: "Português" }));
    expect(update).toHaveBeenCalledWith({ ui_lang: "pt" });
    await userEvent.click(screen.getByRole("button", { name: "Escuro" }));
    expect(screen.getByRole("button", { name: "Escuro" })).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(screen.getByRole("button", { name: "Claro" }));
    expect(update).toHaveBeenCalledWith({ theme: "light" });
  });
});
