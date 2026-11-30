import { expect, profiles, signIn, test } from "./fixtures";

test("home follows the prototype and links to every study area", async ({ page, seed }) => {
  await seed("ana@example.com", "Ana");
  await signIn(page, "ana@example.com");
  await expect(page.getByText("Comece escolhendo o seu nível")).toBeVisible();

  const nav = page.getByRole("navigation", { name: "Navegação principal" });
  for (const [name, path, heading] of [
    ["Diário", "/diario", "Diário"],
    ["Leituras", "/leituras", "Leituras"],
    ["Listening", "/listening", "Listening"],
    ["Conversa", "/conversa", "Conversa"],
  ]) {
    await nav.getByRole("link", { name }).click();
    await expect(page).toHaveURL(path);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(heading);
    await expect(page.getByText("Estamos preparando esta parte")).toBeVisible();
  }
  await nav.getByRole("link", { name: "Início" }).click();
  await expect(page).toHaveURL("/");
});

test("level chosen in the profile shows on home and is saved", async ({ page, seed }) => {
  const user = await seed("ana@example.com", "Ana");
  await signIn(page, "ana@example.com");
  await page.getByRole("link", { name: /Escolher/ }).click();
  await expect(page).toHaveURL("/perfil");
  await page.getByRole("button", { name: "B1", exact: true }).click();
  await expect(page.getByRole("button", { name: "B1", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("link", { name: "Voltar" }).click();
  await expect(page.getByText("Trocar nível")).toBeVisible();
  await expect(page.locator(".stat-value").first()).toHaveText("B1");
  expect((await profiles(page)).find((p) => p.id === user.id)?.level).toBe("B1");
});

test("name can be changed", async ({ page, seed }) => {
  await seed("ana@example.com", "Ana");
  await signIn(page, "ana@example.com");
  await page.goto("/perfil");
  await page.getByLabel("Como quer ser chamado").fill("Aninha");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByRole("button", { name: "Salvo" })).toBeVisible();
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Olá, Aninha");
});

test("language and theme switch everywhere and survive a reload", async ({ page, seed }) => {
  await seed("ana@example.com", "Ana");
  await signIn(page, "ana@example.com");
  await page.getByRole("button", { name: "Mudar idioma do app para inglês" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Hi, Ana");
  await expect(page.getByRole("navigation", { name: "Main navigation" })).toBeVisible();

  await page.getByRole("button", { name: "Switch to dark theme" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByText("Practice")).toBeVisible();
});

test("account preferences follow the user to another device", async ({ browser, page, seed }) => {
  await seed("ana@example.com", "Ana");
  await signIn(page, "ana@example.com");
  await page.goto("/perfil");
  await page.getByRole("button", { name: "English" }).click();
  await page.getByRole("button", { name: "Dark", exact: true }).click();
  await page.getByRole("button", { name: "C1" }).click();
  await expect(page.getByRole("button", { name: "C1" })).toHaveAttribute("aria-pressed", "true");

  const other = await browser.newContext({ colorScheme: "light" });
  const phone = await other.newPage();
  await signIn(phone, "ana@example.com");
  await expect(phone.getByRole("heading", { level: 1 })).toHaveText("Hi, Ana");
  await expect(phone.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(phone.locator(".stat-value").first()).toHaveText("C1");
  await other.close();
});

test("is installable: manifest, icons and service worker", async ({ request }) => {
  const manifest = await (await request.get("/manifest.webmanifest")).json();
  expect(manifest).toMatchObject({ name: "Lingo Diary", display: "standalone", start_url: "/" });
  for (const icon of manifest.icons) {
    expect((await request.get(icon.src)).status(), icon.src).toBe(200);
  }
  const sw = await request.get("/sw.js");
  expect(sw.status()).toBe(200);
  expect(sw.headers()["cache-control"]).toContain("no-cache");
  expect((await request.get("/offline")).status()).toBe(200);
});

test("has no horizontal scroll on the main screens", async ({ page, seed }) => {
  await seed("ana@example.com", "Ana");
  await signIn(page, "ana@example.com");
  for (const path of ["/", "/perfil", "/diario"]) {
    await page.goto(path);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, path).toBeLessThanOrEqual(0);
  }
});
