import { expect, PASSWORD, profiles, signIn, test } from "./fixtures";

test("signed-out visitors land on the login page", async ({ page }) => {
  await page.goto("/perfil");
  await expect(page).toHaveURL("/login");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Estude inglês um pouco todos os dias");
});

test("sign up asks to confirm the e-mail and keeps the chosen language", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("button", { name: "Mudar idioma do app para inglês" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Study English a little every day");
  await page.getByRole("button", { name: "Sign up" }).click();
  await page.getByLabel("Name").fill("Ana");
  await page.getByLabel("Email").fill("ana@example.com");
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign up", exact: true }).click();
  await expect(page.locator(".notice")).toContainText("confirmation link");
  expect((await profiles(page))[0]).toMatchObject({ display_name: "Ana", ui_lang: "en" });
});

test("wrong password shows an error", async ({ page, seed }) => {
  await seed("ana@example.com");
  await page.goto("/login");
  await page.getByLabel("E-mail").fill("ana@example.com");
  await page.getByLabel("Senha").fill("wrong-password");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.locator(".notice")).toContainText("Não foi possível entrar");
  await expect(page).toHaveURL("/login");
});

test("sign in, then sign out", async ({ page, seed }) => {
  await seed("ana@example.com", "Ana Maria");
  await signIn(page, "ana@example.com");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Olá, Ana");
  await page.goto("/login");
  await expect(page).toHaveURL("/");

  await page.getByRole("link", { name: "Perfil" }).click();
  await page.getByRole("button", { name: "Sair" }).click();
  await expect(page).toHaveURL("/login");
  await page.goto("/");
  await expect(page).toHaveURL("/login");
});

test("Google sign-in comes back signed in", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("button", { name: "Continuar com Google" }).click();
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Olá, Google");
});

test("a broken sign-in link explains what happened", async ({ page }) => {
  await page.goto("/auth/callback?code=expired");
  await expect(page).toHaveURL("/login?error=callback");
  await expect(page.locator(".notice")).toContainText("expirou");
});
