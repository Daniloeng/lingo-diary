import { expect, signIn, tables, test } from "./fixtures";

test("listening: dictation is checked word by word", async ({ page, seed }) => {
  await seed("ana@example.com", "Ana");
  await signIn(page, "ana@example.com");
  await page.getByRole("navigation", { name: "Navegação principal" }).getByRole("link", { name: "Listening" }).click();
  await page.getByRole("link", { name: "A1", exact: true }).click();
  await expect(page).toHaveURL("/listening?nivel=A1&modo=ditado");
  await expect(page.getByText("Frase 1 de 6")).toBeVisible();

  await page.getByLabel("Sua resposta").fill("I have a dog");
  await page.getByRole("button", { name: "Conferir" }).click();
  await expect(page.getByText("80% de acerto")).toBeVisible();
  await expect(page.locator(".diff del")).toHaveText("small");

  await page.getByRole("button", { name: "Próximo" }).click();
  await expect(page.getByText("Frase 2 de 6")).toBeVisible();
  expect((await tables(page)).listening_attempts).toMatchObject([{ item_id: "d-a1-1", mode: "dictation", score: 80 }]);
});

test("listening: comprehension gets AI feedback and shows the transcript", async ({ page, seed }) => {
  await seed("ana@example.com", "Ana");
  await signIn(page, "ana@example.com");
  await page.goto("/listening?nivel=A1&modo=compreensao");
  await expect(page.getByText("At the Market")).toBeVisible();
  await page.getByLabel("Sua resposta").fill("Paula vai ao market com a mãe");
  await page.getByRole("button", { name: "Conferir" }).click();
  await expect(page.getByText("90% de acerto")).toBeVisible();
  await expect(page.getByText("Você entendeu a ideia principal.")).toBeVisible();
  await expect(page.getByText(/Every Saturday I go to the market/)).toBeVisible();
});

test("conversation: chat on a topic, finish, see corrections and save a word", async ({ page, seed }) => {
  await seed("ana@example.com", "Ana");
  await signIn(page, "ana@example.com");
  await page.getByRole("navigation", { name: "Navegação principal" }).getByRole("link", { name: "Conversa" }).click();
  await expect(page.getByText(/Suas conversas terminadas aparecem aqui/)).toBeVisible();

  await page.getByRole("button", { name: "Viagens" }).click();
  await expect(page.getByText("Hi! What do you like to do at the weekend?")).toBeVisible();
  await page.getByLabel("Escreva em inglês…").fill("Last weekend I go to the beach.");
  await page.getByRole("button", { name: "Enviar" }).click();
  await expect(page.getByText(/That sounds great!/)).toBeVisible();

  await page.getByRole("button", { name: "Terminar e ver correções" }).click();
  await expect(page).toHaveURL(/\/conversa\/[0-9a-f-]{36}$/);
  await expect(page.getByText("Boa conversa! Pratique o passado.")).toBeVisible();
  await expect(page.getByText("Use o passado.")).toBeVisible();
  await page.getByRole("button", { name: "Salvar: weekend" }).click();
  await expect(page.getByRole("button", { name: "Salva: weekend" })).toBeVisible();

  const saved = await tables(page);
  expect(saved.conversations).toMatchObject([{ topic: "Viagens", messages: [{ role: "assistant" }, { role: "user" }, { role: "assistant" }] }]);
  expect(saved.vocabulary.map((w) => w.term)).toEqual(["weekend"]);

  await page.getByRole("link", { name: "Voltar" }).click();
  await expect(page.getByRole("link", { name: /Viagens/ })).toBeVisible();
});
