import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AppHeader } from "@/components/AppHeader";
import { BottomNav } from "@/components/BottomNav";
import { Icon } from "@/components/Icon";
import { InstallButton } from "@/components/InstallButton";
import { LangToggle, ThemeToggle } from "@/components/PrefToggles";
import { ServiceWorkerRegister } from "@/components/ServiceWorkerRegister";
import { nav, renderWithPrefs } from "../helpers";

vi.mock("next/navigation", () => import("../mocks/next-navigation"));
vi.mock("@/lib/supabase/client", () => ({ createClient: vi.fn() }));

afterEach(() => {
  nav.pathname = "/";
  vi.unstubAllEnvs();
});

describe("Icon", () => {
  it("draws a stroke icon hidden from screen readers", () => {
    const { container } = render(<Icon name="home" size={30} />);
    const svg = container.querySelector("svg")!;
    expect(svg).toHaveAttribute("aria-hidden", "true");
    expect(svg).toHaveAttribute("width", "30");
    expect(container.querySelector("path")!.getAttribute("d")).toMatch(/^M3 11/);
  });

  it("draws the Google logo in colour", () => {
    const { container } = render(<Icon name="google" />);
    expect(container.querySelector("path")).toHaveAttribute("fill", "#EA4335");
  });
});

describe("LangToggle and ThemeToggle", () => {
  it("switches between Portuguese and English", async () => {
    renderWithPrefs(<LangToggle />);
    const btn = screen.getByRole("button", { name: "Mudar idioma do app para inglês" });
    expect(btn).toHaveTextContent("EN");
    await userEvent.click(btn);
    const back = screen.getByRole("button", { name: "Switch app language to Portuguese" });
    expect(back).toHaveTextContent("PT");
    await userEvent.click(back);
    expect(screen.getByRole("button", { name: "Mudar idioma do app para inglês" })).toBeInTheDocument();
  });

  it("switches between light and dark", async () => {
    renderWithPrefs(<ThemeToggle />, { theme: "light" });
    await userEvent.click(screen.getByRole("button", { name: "Mudar para tema escuro" }));
    expect(document.documentElement.dataset.theme).toBe("dark");
    await userEvent.click(screen.getByRole("button", { name: "Mudar para tema claro" }));
    expect(document.documentElement.dataset.theme).toBe("light");
  });
});

describe("BottomNav", () => {
  it("lists home and the four study areas, marking the current one", () => {
    nav.pathname = "/leituras";
    renderWithPrefs(<BottomNav />);
    const links = screen.getAllByRole("link");
    expect(links.map((l) => l.getAttribute("href"))).toEqual(["/", "/diario", "/leituras", "/listening", "/conversa"]);
    expect(screen.getByRole("link", { name: /Leituras/ })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: /Início/ })).not.toHaveAttribute("aria-current");
  });

  it("marks home on the home page", () => {
    renderWithPrefs(<BottomNav />, { locale: "en" });
    expect(screen.getByRole("link", { name: /Home/ })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("navigation", { name: "Main navigation" })).toBeInTheDocument();
  });
});

describe("AppHeader", () => {
  it("greets on the home page with the date and an avatar", () => {
    renderWithPrefs(<AppHeader name="danilo" />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Olá, danilo");
    expect(screen.getByRole("link", { name: "Perfil" })).toHaveTextContent("D");
    expect(screen.queryByRole("link", { name: "Voltar" })).not.toBeInTheDocument();
    const date = new Intl.DateTimeFormat("pt-BR", { weekday: "long" }).format(new Date());
    expect(screen.getByText(new RegExp(date, "i"))).toBeInTheDocument();
  });

  it("shows the profile title with a back link", () => {
    nav.pathname = "/perfil";
    renderWithPrefs(<AppHeader name="" />, { locale: "en" });
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Profile");
    expect(screen.getByRole("link", { name: "Back" })).toHaveAttribute("href", "/");
    expect(screen.getByRole("link", { name: "Profile" })).toHaveTextContent("?");
  });

  it.each([
    ["/vocabulario", "Vocabulário", "/"],
    ["/leituras/a1-my-morning", "Leituras", "/leituras"],
    ["/conversa/abc", "Conversa", "/conversa"],
    ["/flashcards", "Flashcards", "/"],
    ["/progresso", "Progresso", "/"],
    ["/nivelamento", "Teste de nivelamento", "/"],
    ["/imagens", "Imagens", "/"],
  ])("gives %s a title and a back link", (path, title, back) => {
    nav.pathname = path;
    renderWithPrefs(<AppHeader name="Ana" />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(title);
    expect(screen.getByRole("link", { name: "Voltar" })).toHaveAttribute("href", back);
  });

  it("names the study area", () => {
    nav.pathname = "/conversa";
    renderWithPrefs(<AppHeader name="Ana" />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Conversa");
  });

  it("falls back to the app name elsewhere", () => {
    nav.pathname = "/other";
    renderWithPrefs(<AppHeader name="Ana" />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Lingo Diary");
  });
});

describe("InstallButton", () => {
  it("explains how to install and offers the browser prompt", async () => {
    renderWithPrefs(<InstallButton />);
    expect(screen.getByText("Instalar no celular")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Instalar app/ })).not.toBeInTheDocument();

    const prompt = vi.fn().mockResolvedValue(undefined);
    const event = Object.assign(new Event("beforeinstallprompt", { cancelable: true }), { prompt });
    act(() => {
      window.dispatchEvent(event);
    });
    expect(event.defaultPrevented).toBe(true);
    await userEvent.click(screen.getByRole("button", { name: /Instalar app/ }));
    expect(prompt).toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: /Instalar app/ })).not.toBeInTheDocument();
  });

  it("hides itself when the app is already installed", () => {
    const original = window.matchMedia;
    window.matchMedia = ((q: string) => ({ ...original(q), matches: q.includes("standalone") })) as typeof window.matchMedia;
    renderWithPrefs(<InstallButton />);
    expect(screen.queryByText("Instalar no celular")).not.toBeInTheDocument();
    window.matchMedia = original;
  });
});

describe("ServiceWorkerRegister", () => {
  it("does nothing outside production", () => {
    const register = vi.fn().mockResolvedValue({});
    Object.defineProperty(navigator, "serviceWorker", { value: { register }, configurable: true });
    render(<ServiceWorkerRegister />);
    expect(register).not.toHaveBeenCalled();
  });

  it("registers the service worker in production", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const register = vi.fn().mockRejectedValue(new Error("blocked"));
    Object.defineProperty(navigator, "serviceWorker", { value: { register }, configurable: true });
    render(<ServiceWorkerRegister />);
    await act(async () => {});
    expect(register).toHaveBeenCalledWith("/sw.js", { scope: "/" });
  });

  it("skips browsers without service workers", () => {
    vi.stubEnv("NODE_ENV", "production");
    // @ts-expect-error removing for the test
    delete navigator.serviceWorker;
    expect(() => render(<ServiceWorkerRegister />)).not.toThrow();
  });
});
