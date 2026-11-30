import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PrefsProvider, ProfileSync, usePrefs } from "@/components/PrefsProvider";
import type { Profile } from "@/lib/prefs";
import { router } from "../helpers";

const update = vi.fn();
const eq = vi.fn();

vi.mock("next/navigation", () => import("../mocks/next-navigation"));
vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({
    from: () => ({ update: (fields: unknown) => (update(fields), { eq }) }),
  }),
}));

function Probe() {
  const p = usePrefs();
  return (
    <div>
      <span data-testid="locale">{p.locale}</span>
      <span data-testid="theme">{String(p.theme)}</span>
      <span data-testid="resolved">{p.resolvedTheme}</span>
      <span data-testid="text">{p.t.signIn}</span>
      <button onClick={() => p.setLocale(p.locale === "pt" ? "en" : "pt")}>lang</button>
      <button onClick={() => p.setTheme("dark")}>dark</button>
      <button onClick={async () => document.body.setAttribute("data-saved", String(await p.saveProfile({ level: "A2" })))}>
        save
      </button>
    </div>
  );
}

const profile = (over: Partial<Profile> = {}): Profile => ({
  id: "u1",
  display_name: "Ana",
  ui_lang: null,
  theme: null,
  level: null,
  ...over,
});

beforeEach(() => {
  eq.mockResolvedValue({ error: null });
  document.documentElement.removeAttribute("data-theme");
  document.head.innerHTML = '<meta name="theme-color" content="#fff">';
});

describe("PrefsProvider", () => {
  it("throws outside the provider", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => render(<Probe />)).toThrow("usePrefs must be used inside PrefsProvider");
    spy.mockRestore();
  });

  it("starts from the device values and follows the system theme", () => {
    render(
      <PrefsProvider initialLocale="en" initialTheme={null}>
        <Probe />
      </PrefsProvider>,
    );
    expect(screen.getByTestId("locale")).toHaveTextContent("en");
    expect(screen.getByTestId("text")).toHaveTextContent("Sign in");
    expect(screen.getByTestId("theme")).toHaveTextContent("null");
    expect(screen.getByTestId("resolved")).toHaveTextContent("light");
    expect(document.documentElement.dataset.theme).toBeUndefined();
  });

  it("uses the dark system theme when the device prefers it", () => {
    const original = window.matchMedia;
    window.matchMedia = ((q: string) => ({ ...original(q), matches: true })) as typeof window.matchMedia;
    render(
      <PrefsProvider initialLocale="pt" initialTheme={null}>
        <Probe />
      </PrefsProvider>,
    );
    expect(screen.getByTestId("resolved")).toHaveTextContent("dark");
    window.matchMedia = original;
  });

  it("changes language: cookie, html lang and a refresh", async () => {
    render(
      <PrefsProvider initialLocale="pt" initialTheme="light">
        <Probe />
      </PrefsProvider>,
    );
    await userEvent.click(screen.getByText("lang"));
    expect(screen.getByTestId("locale")).toHaveTextContent("en");
    expect(document.cookie).toContain("ld-lang=en");
    expect(document.documentElement.lang).toBe("en");
    expect(router.refresh).toHaveBeenCalled();
    // Not signed in: nothing is saved to the account.
    expect(update).not.toHaveBeenCalled();
    await userEvent.click(screen.getByText("lang"));
    expect(document.documentElement.lang).toBe("pt-BR");
  });

  it("changes theme on the page and in the cookie", async () => {
    render(
      <PrefsProvider initialLocale="pt" initialTheme="light">
        <Probe />
      </PrefsProvider>,
    );
    expect(document.documentElement.dataset.theme).toBe("light");
    await userEvent.click(screen.getByText("dark"));
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(document.cookie).toContain("ld-theme=dark");
    expect(document.querySelector('meta[name="theme-color"]')!.getAttribute("content")).toBe("#0F1115");
  });

  it("does not save the profile before it is known", async () => {
    render(
      <PrefsProvider initialLocale="pt" initialTheme="light">
        <Probe />
      </PrefsProvider>,
    );
    await userEvent.click(screen.getByText("save"));
    expect(document.body.getAttribute("data-saved")).toBe("false");
  });
});

describe("ProfileSync", () => {
  it("gives a new account this device's choices", async () => {
    render(
      <PrefsProvider initialLocale="en" initialTheme="dark">
        <ProfileSync profile={profile()} />
        <Probe />
      </PrefsProvider>,
    );
    await act(async () => {});
    expect(update).toHaveBeenCalledWith({ ui_lang: "en", theme: "dark" });
    expect(eq).toHaveBeenCalledWith("id", "u1");
  });

  it("does not save a theme the device never chose", async () => {
    render(
      <PrefsProvider initialLocale="pt" initialTheme={null}>
        <ProfileSync profile={profile()} />
      </PrefsProvider>,
    );
    await act(async () => {});
    expect(update).toHaveBeenCalledWith({ ui_lang: "pt" });
  });

  it("applies the account's choices on a new device", async () => {
    render(
      <PrefsProvider initialLocale="pt" initialTheme="light">
        <ProfileSync profile={profile({ ui_lang: "en", theme: "dark" })} />
        <Probe />
      </PrefsProvider>,
    );
    await act(async () => {});
    expect(screen.getByTestId("locale")).toHaveTextContent("en");
    expect(screen.getByTestId("theme")).toHaveTextContent("dark");
    expect(document.cookie).toContain("ld-lang=en");
    expect(document.cookie).toContain("ld-theme=dark");
    expect(document.documentElement.lang).toBe("en");
    expect(router.refresh).toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
  });

  it("applies Portuguese from the account too", async () => {
    render(
      <PrefsProvider initialLocale="en" initialTheme="light">
        <ProfileSync profile={profile({ ui_lang: "pt", theme: "light" })} />
        <Probe />
      </PrefsProvider>,
    );
    await act(async () => {});
    expect(document.documentElement.lang).toBe("pt-BR");
  });

  it("changes nothing when device and account agree", async () => {
    render(
      <PrefsProvider initialLocale="pt" initialTheme="light">
        <ProfileSync profile={profile({ ui_lang: "pt", theme: "light" })} />
      </PrefsProvider>,
    );
    await act(async () => {});
    expect(update).not.toHaveBeenCalled();
    expect(router.refresh).not.toHaveBeenCalled();
  });

  it("then saves later changes to the account", async () => {
    render(
      <PrefsProvider initialLocale="pt" initialTheme="light">
        <ProfileSync profile={profile({ ui_lang: "pt", theme: "light" })} />
        <Probe />
      </PrefsProvider>,
    );
    await act(async () => {});
    await userEvent.click(screen.getByText("dark"));
    expect(update).toHaveBeenCalledWith({ theme: "dark" });
    await userEvent.click(screen.getByText("save"));
    expect(document.body.getAttribute("data-saved")).toBe("true");
    eq.mockResolvedValue({ error: { message: "x" } });
    await userEvent.click(screen.getByText("save"));
    expect(document.body.getAttribute("data-saved")).toBe("false");
  });
});
