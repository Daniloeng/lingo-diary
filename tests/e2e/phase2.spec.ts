import { addRows, expect, signIn, tables, test } from "./fixtures";

test.describe("diary", () => {
  test("write, save, correct with AI and keep a new word", async ({ page, seed }) => {
    await seed("ana@example.com", "Ana");
    await signIn(page, "ana@example.com");
    await page.goto("/diario");
    await expect(page.getByRole("heading", { level: 2, name: "Hoje" })).toBeVisible();

    const text = page.getByRole("textbox", { name: "Diário" });
    await text.fill("Yesterday I go to the beach with my friends.");
    await expect(page.getByText("9 palavras")).toBeVisible();
    await page.getByRole("button", { name: "Salvar página" }).click();
    await expect(page.getByText("Página salva")).toBeVisible();

    await page.reload();
    await expect(text).toHaveValue("Yesterday I go to the beach with my friends.");

    await page.getByRole("button", { name: "Corrigir com IA" }).click();
    const feedback = page.getByRole("region", { name: "Correção da IA" });
    await expect(feedback.getByText("Yesterday I went to the beach with my friends.")).toBeVisible();
    await expect(feedback.getByText("Use o passado: went.")).toBeVisible();
    await feedback.getByRole("button", { name: "Salvar: commute" }).click();
    await expect(feedback.getByRole("button", { name: "Salva: commute" })).toBeVisible();

    const saved = await tables(page);
    expect(saved.diary_entries).toHaveLength(1);
    expect(saved.diary_entries[0].feedback).toBeTruthy();
    expect(saved.vocabulary.map((w) => w.term)).toEqual(["commute"]);

    // The feedback stays after a reload.
    await page.reload();
    await expect(page.getByText("Use o passado: went.")).toBeVisible();
  });

  test("older pages open from the history", async ({ page, seed }) => {
    const user = await seed("ana@example.com", "Ana");
    await addRows(page, "diary_entries", [
      { user_id: user.id, entry_date: "2026-01-05", content: "A cold day in January.", feedback: null },
    ]);
    await signIn(page, "ana@example.com");
    await page.goto("/diario");
    await page.getByRole("link", { name: /A cold day in January/ }).click();
    await expect(page).toHaveURL("/diario?data=2026-01-05");
    await expect(page.getByRole("textbox", { name: "Diário" })).toHaveValue("A cold day in January.");
    await page.getByRole("link", { name: "Hoje" }).click();
    await expect(page.getByRole("heading", { level: 2, name: "Hoje" })).toBeVisible();
  });

  test("speaking writes into the page", async ({ page, seed }) => {
    // Headless Chromium has no microphone: a fake recognizer says one phrase.
    await page.addInitScript(() => {
      class FakeRecognition {
        onresult: ((e: unknown) => void) | null = null;
        onend: (() => void) | null = null;
        onerror = null;
        lang = "";
        continuous = false;
        interimResults = false;
        start() {
          setTimeout(() => this.onresult?.({ resultIndex: 0, results: [{ isFinal: true, 0: { transcript: "I feel great today" } }] }), 50);
        }
        stop() {
          this.onend?.();
        }
      }
      Object.assign(window, { SpeechRecognition: FakeRecognition });
    });
    await seed("ana@example.com", "Ana");
    await signIn(page, "ana@example.com");
    await page.goto("/diario");
    await page.getByRole("button", { name: "Falar" }).click();
    await expect(page.getByRole("textbox", { name: "Diário" })).toHaveValue("I feel great today");
    await page.getByRole("button", { name: "Parar" }).click();
    await expect(page.getByRole("button", { name: "Falar" })).toBeVisible();
  });
});

test.describe("reading", () => {
  test("read a text by level, look up and save a word, answer the questions", async ({ page, seed }) => {
    await seed("ana@example.com", "Ana");
    await signIn(page, "ana@example.com");
    await page.getByRole("navigation", { name: "Navegação principal" }).getByRole("link", { name: "Leituras" }).click();
    // No level in the profile yet: B1 is used.
    await expect(page.getByRole("link", { name: "B1", exact: true })).toHaveAttribute("aria-current", "true");

    await page.getByRole("link", { name: "Livros", exact: true }).click();
    await expect(page).toHaveURL("/leituras?nivel=B1&tipo=book");
    await page.getByRole("link", { name: "A2", exact: true }).click();
    await expect(page.getByText("Nenhuma leitura deste tipo neste nível ainda.")).toBeVisible();
    await page.getByRole("link", { name: "Todos", exact: true }).click();
    await page.getByRole("link", { name: /The First Day at Work/ }).click();

    await expect(page.getByRole("heading", { level: 2, name: "The First Day at Work" })).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Leituras");
    await page.getByRole("button", { name: "nervous", exact: true }).click();
    const sheet = page.getByRole("dialog", { name: "nervous" });
    await expect(sheet.getByText("tradução de nervous")).toBeVisible();
    await sheet.getByRole("button", { name: "Salvar: nervous" }).click();
    await expect(sheet.getByRole("button", { name: "Salva: nervous" })).toBeVisible();
    await sheet.getByRole("button", { name: "Fechar" }).click();
    await expect(sheet).toBeHidden();

    const saved = (await tables(page)).vocabulary;
    expect(saved).toMatchObject([{ term: "nervous", source: "reading", example: "She was very nervous, so she woke up early and left home at half past seven." }]);

    await page.getByRole("radio", { name: "She was nervous" }).check();
    await page.getByRole("radio", { name: "At home" }).check();
    await page.getByRole("button", { name: "Conferir" }).click();
    await expect(page.getByText("Você acertou 1 de 2.")).toBeVisible();
    await expect(page.getByText("Quase. A resposta é: In an Italian restaurant")).toBeVisible();

    await page.getByRole("link", { name: "Voltar" }).click();
    await expect(page).toHaveURL(/\/leituras$/);
  });

  test("the AI writes a new text at the chosen level", async ({ page, seed }) => {
    await seed("ana@example.com", "Ana");
    await signIn(page, "ana@example.com");
    await page.goto("/leituras?nivel=C1");
    const form = page.getByRole("form", { name: "Gerar uma leitura com IA" });
    await form.getByLabel("Tipo").selectOption("article");
    await form.getByLabel("Tema (opcional)").fill("space");
    await form.getByRole("button", { name: "Gerar" }).click();

    await expect(page.getByRole("heading", { level: 2, name: "A Story About space" })).toBeVisible();
    await expect(page.getByText("C1 · Artigos")).toBeVisible();
    await page.getByRole("radio", { name: "Yes" }).check();
    await page.getByRole("button", { name: "Conferir" }).click();
    await expect(page.getByText("Você acertou 1 de 1.")).toBeVisible();

    await page.goto("/leituras?nivel=C1");
    await expect(page.getByRole("link", { name: /A Story About space/ })).toContainText("IA");
    expect((await tables(page)).readings).toMatchObject([{ level: "C1", kind: "article", topic: "space" }]);
  });
});

test("vocabulary: add by hand, find it on home, remove it", async ({ page, seed }) => {
  await seed("ana@example.com", "Ana");
  await signIn(page, "ana@example.com");
  await page.getByRole("link", { name: /Vocabulário/ }).click();
  await expect(page).toHaveURL("/vocabulario");
  await expect(page.getByText(/Nenhuma palavra salva ainda/)).toBeVisible();

  await page.getByLabel("Palavra ou expressão").fill("Lighthouse");
  await page.getByLabel("Tradução").fill("farol");
  await page.getByRole("button", { name: "Adicionar", exact: true }).click();
  await expect(page.getByRole("listitem").filter({ hasText: "lighthouse" })).toContainText("farol");

  await page.getByRole("link", { name: "Voltar" }).click();
  await expect(page.getByRole("link", { name: /Vocabulário/ })).toContainText("1 palavra");

  await page.goto("/vocabulario");
  await page.getByRole("button", { name: "Remover: lighthouse" }).click();
  await expect(page.getByText(/Nenhuma palavra salva ainda/)).toBeVisible();
  await expect.poll(async () => (await tables(page)).vocabulary.length).toBe(0);
});
