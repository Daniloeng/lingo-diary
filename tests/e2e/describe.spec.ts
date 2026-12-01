import { expect, signIn, tables, test } from "./fixtures";

test("describe pictures: write a description, get the three scores and save a word", async ({ page, seed }) => {
  await seed("ana@example.com", "Ana");
  await signIn(page, "ana@example.com");
  await page.getByRole("link", { name: /Descrever imagens/ }).click();
  await expect(page).toHaveURL("/imagens");
  await expect(page.getByRole("heading", { name: "Imagens", exact: true })).toBeVisible();
  await page.getByRole("link", { name: "A2", exact: true }).click();
  await expect(page).toHaveURL("/imagens?nivel=A2");
  await expect(page.getByText("Imagem 1 de 8")).toBeVisible();

  const picture = page.getByRole("img", { name: /Cozinha de manhã/ });
  await expect(picture).toBeVisible();
  expect(await picture.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(800);

  await page.getByLabel("Sua resposta").fill("The woman is cook eggs and the boy is reading.");
  await page.getByRole("button", { name: "Avaliar descrição" }).click();
  await expect(page.getByText("85% de acerto")).toBeVisible();
  await expect(page.getByRole("meter", { name: "Palavras e gramática" })).toHaveAttribute("aria-valuenow", "60");
  await expect(page.getByRole("meter", { name: "Coerência com a imagem" })).toHaveAttribute("aria-valuenow", "90");
  await expect(page.getByText("Boa descrição da cena!")).toBeVisible();
  await expect(page.locator("del", { hasText: "is cook" })).toBeVisible();
  await page.getByRole("button", { name: "Salvar: frying pan" }).click();
  await expect(page.getByRole("button", { name: "Salva: frying pan" })).toBeVisible();

  await page.getByRole("button", { name: "Próximo" }).click();
  await expect(page.getByText("Imagem 2 de 8")).toBeVisible();

  const saved = await tables(page);
  expect(saved.describe_attempts).toMatchObject([{ scene_id: "kitchen", level: "A2", score: 85 }]);
  expect(saved.study_log).toMatchObject([{ kind: "describe", ref: "kitchen" }]);
  expect(saved.vocabulary.map((w) => w.term)).toEqual(["frying pan"]);
});

test("describe pictures: a description that does not match the picture loses coherence", async ({ page, seed }) => {
  await seed("ana@example.com", "Ana");
  await signIn(page, "ana@example.com");
  await page.goto("/imagens?nivel=B1");
  await page.getByLabel("Sua resposta").fill("There is a big dog in the kitchen.");
  await page.getByRole("button", { name: "Avaliar descrição" }).click();
  await expect(page.getByText("Não há cachorro na imagem.")).toBeVisible();
  await expect(page.getByRole("meter", { name: "Coerência com a imagem" })).toHaveAttribute("aria-valuenow", "30");
  await page.getByRole("link", { name: "Voltar" }).click();
  await expect(page).toHaveURL("/");
});
