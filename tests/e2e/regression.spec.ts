import { addRows, expect, profiles, signIn, tables, test } from "./fixtures";

// Regression suite: cross-cutting checks over every main screen, plus one
// end-to-end journey through the study areas. The feature specs cover each
// area in depth; this file guards against breaks between them.

const SCREENS = [
  { path: "/", pt: "Olá, Ana", en: "Hi, Ana" },
  { path: "/perfil", pt: "Perfil", en: "Profile" },
  { path: "/diario", pt: "Diário", en: "Journal" },
  { path: "/leituras", pt: "Leituras", en: "Reading" },
  { path: "/vocabulario", pt: /Vocabulário/, en: /Vocabulary/ },
  { path: "/listening", pt: "Listening", en: "Listening" },
  { path: "/conversa", pt: "Conversa", en: "Conversation" },
  { path: "/imagens", pt: "Imagens", en: /Pictures|Images/ },
  { path: "/flashcards", pt: /Flashcards/, en: /Flashcards/ },
  { path: "/progresso", pt: /Progresso/, en: /Progress/ },
  { path: "/nivelamento", pt: /nível|Nivelamento/i, en: /level|Placement/i },
] as const;

test.describe("regression", () => {
  test("signed-out visitors are sent to login from every protected screen", async ({ page }) => {
    for (const { path } of SCREENS) {
      await page.goto(path);
      await expect(page, path).toHaveURL("/login");
    }
  });

  test("every screen opens without errors in Portuguese and light theme", async ({ page, seed }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(`${page.url()}: ${e.message}`));
    await seed("ana@example.com", "Ana");
    await signIn(page, "ana@example.com");
    for (const { path, pt } of SCREENS) {
      const res = await page.goto(path);
      expect(res?.status(), path).toBe(200);
      await expect(page.getByRole("heading", { level: 1 }), path).toHaveText(pt);
      await expect(page.locator("html")).toHaveAttribute("lang", "pt-BR");
    }
    expect(errors).toEqual([]);
  });

  test("every screen opens without errors in English and dark theme", async ({ page, seed }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(`${page.url()}: ${e.message}`));
    await seed("ana@example.com", "Ana");
    await signIn(page, "ana@example.com");
    await page.goto("/perfil");
    await page.getByRole("button", { name: "English" }).click();
    await page.getByRole("button", { name: "Dark", exact: true }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

    for (const { path, en } of SCREENS) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 }), path).toHaveText(en);
      await expect(page.locator("html"), path).toHaveAttribute("data-theme", "dark");
      await expect(page.locator("html"), path).toHaveAttribute("lang", "en");
    }
    expect(errors).toEqual([]);
  });

  test("when the AI fails the diary keeps the text and shows an error", async ({ page, seed }) => {
    await seed("ana@example.com", "Ana");
    await signIn(page, "ana@example.com");
    await page.goto("/diario");
    const text = page.getByRole("textbox", { name: "Diário" });
    await text.fill("FAIL_AI today I studied English.");
    await page.getByRole("button", { name: "Corrigir com IA" }).click();
    await expect(page.locator(".notice.error")).toBeVisible();
    await expect(text).toHaveValue("FAIL_AI today I studied English.");
    await expect(page.getByRole("region", { name: "Correção da IA" })).toBeHidden();
  });

  test("a finished conversation reopens from the history", async ({ page, seed }) => {
    const user = await seed("ana@example.com", "Ana");
    await addRows(page, "conversations", [
      {
        id: "11111111-2222-4333-8444-555555555555",
        user_id: user.id,
        topic: "Comida",
        level: "B1",
        messages: [
          { role: "assistant", content: "What did you eat today?" },
          { role: "user", content: "I eated pasta." },
        ],
        summary: { summary: "Cuidado com verbos irregulares.", corrections: [], newWords: [] },
        created_at: "2026-12-01T12:00:00Z",
      },
    ]);
    await signIn(page, "ana@example.com");
    await page.goto("/conversa");
    await page.getByRole("link", { name: /Comida/ }).click();
    await expect(page).toHaveURL("/conversa/11111111-2222-4333-8444-555555555555");
    await expect(page.getByText("Cuidado com verbos irregulares.")).toBeVisible();
    // The transcript starts collapsed.
    await expect(page.getByText("I eated pasta.")).toBeHidden();
    await page.locator("details > summary").click();
    await expect(page.getByText("What did you eat today?")).toBeVisible();
    await expect(page.getByText("I eated pasta.")).toBeVisible();
  });

  test("full journey: placement, diary, word to flashcard, progress and home", async ({ page, seed }) => {
    const user = await seed("ana@example.com", "Ana");
    await signIn(page, "ana@example.com");

    // 1. Placement test sets the level.
    await page.goto("/nivelamento");
    await page.getByRole("button", { name: "Fazer o teste" }).click();
    for (const answer of ["is", "drink", "green", "went", "heavier", "any"]) {
      await page.getByRole("button", { name: answer, exact: true }).click();
    }
    for (let i = 0; i < 12; i++) await page.getByRole("button", { name: "Não sei" }).click();
    await page.getByRole("button", { name: "Usar este nível" }).click();
    await expect.poll(async () => (await profiles(page)).find((p) => p.id === user.id)?.level).toBe("A2");

    // 2. Diary: write, correct and keep a word.
    await page.goto("/diario");
    await page.getByRole("textbox", { name: "Diário" }).fill("Yesterday I go to the beach with my friends.");
    await page.getByRole("button", { name: "Salvar página" }).click();
    await expect(page.getByText("Página salva")).toBeVisible();
    await page.getByRole("button", { name: "Corrigir com IA" }).click();
    await page.getByRole("button", { name: "Salvar: commute" }).click();
    await expect(page.getByRole("button", { name: "Salva: commute" })).toBeVisible();

    // 3. The saved word shows in the vocabulary list.
    await page.goto("/vocabulario");
    await expect(page.getByRole("listitem").filter({ hasText: "commute" })).toBeVisible();

    // 4. A new word is due right away in flashcards.
    await page.goto("/flashcards");
    await expect(page.getByText("commute")).toBeVisible();
    await page.getByRole("button", { name: "Mostrar resposta" }).click();
    await page.getByRole("button", { name: "Bom" }).click();
    await expect(page.getByText("Revisão de hoje concluída!")).toBeVisible();

    // 5. Listening counts toward the goal.
    await page.goto("/listening?nivel=A1");
    await page.getByLabel("Sua resposta").fill("I have a small dog");
    await page.getByRole("button", { name: "Conferir" }).click();
    await expect(page.getByText("100% de acerto")).toBeVisible();

    // 6. Progress and home reflect the day.
    await page.goto("/progresso");
    await expect(page.locator(".stat-value").first()).toHaveText("1 dia");
    await page.goto("/");
    await expect(page.locator(".stat-value").first()).toHaveText("A2");
    await expect(page.getByRole("link", { name: /^Sequência/ })).toContainText("1 dia");

    const saved = await tables(page);
    expect(saved.diary_entries).toHaveLength(1);
    expect(saved.vocabulary.map((w) => w.term)).toEqual(["commute"]);
    expect(saved.study_log.length).toBeGreaterThanOrEqual(2);
  });
});
