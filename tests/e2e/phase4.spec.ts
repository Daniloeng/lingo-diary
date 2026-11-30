import { addRows, expect, profiles, signIn, tables, test } from "./fixtures";

test("flashcards: review due words with spaced repetition", async ({ page, seed }) => {
  const user = await seed("ana@example.com", "Ana");
  await addRows(page, "vocabulary", [
    { user_id: user.id, term: "commute", translation: "trajeto", due_at: "2020-01-01T00:00:00Z", interval_days: 0, ease: 2.5, reps: 0, lapses: 0 },
    { user_id: user.id, term: "later", translation: "depois", due_at: "2999-01-01T00:00:00Z", interval_days: 0, ease: 2.5, reps: 0, lapses: 0 },
  ]);
  await signIn(page, "ana@example.com");
  await expect(page.getByText("1 cartão para revisar")).toBeVisible();
  await page.getByRole("link", { name: /1 cartão para revisar/ }).click();
  await expect(page).toHaveURL("/flashcards");

  await expect(page.getByText("commute")).toBeVisible();
  await expect(page.getByText("later")).toBeHidden();
  await page.getByRole("button", { name: "Mostrar resposta" }).click();
  await expect(page.getByText("trajeto")).toBeVisible();
  await page.getByRole("button", { name: "Bom" }).click();
  await expect(page.getByText("Revisão de hoje concluída!")).toBeVisible();

  const word = (await tables(page)).vocabulary.find((w) => w.term === "commute")!;
  expect(word).toMatchObject({ reps: 1, interval_days: 1 });
  expect((await tables(page)).study_log).toMatchObject([{ kind: "review" }]);
});

test("progress: activities fill the daily goal and start a streak", async ({ page, seed }) => {
  await seed("ana@example.com", "Ana");
  await signIn(page, "ana@example.com");
  await page.getByRole("link", { name: /Progresso/ }).click();
  await expect(page).toHaveURL("/progresso");
  await expect(page.getByText("0 de 3 atividades")).toBeVisible();

  await page.getByRole("button", { name: "1 atividade" }).click();
  await expect(page.getByRole("button", { name: "1 atividade" })).toHaveAttribute("aria-pressed", "true");

  await page.goto("/listening?nivel=A1");
  await page.getByLabel("Sua resposta").fill("I have a small dog");
  await page.getByRole("button", { name: "Conferir" }).click();
  await expect(page.getByText("100% de acerto")).toBeVisible();

  await page.goto("/progresso");
  await expect(page.getByText("Meta de hoje cumprida!")).toBeVisible();
  await expect(page.locator(".stat-value").first()).toHaveText("1 dia");
  await page.goto("/");
  await expect(page.getByRole("link", { name: /^Sequência/ })).toContainText("1 dia");
});

test("placement test suggests a level and saves it to the profile", async ({ page, seed }) => {
  const user = await seed("ana@example.com", "Ana");
  await signIn(page, "ana@example.com");
  await page.getByRole("link", { name: /Comece escolhendo o seu nível/ }).click();
  await expect(page).toHaveURL("/nivelamento");
  await page.getByRole("button", { name: "Fazer o teste" }).click();

  // Right answers for A1 and A2, then "I don't know".
  const right = ["is", "drink", "green", "went", "heavier", "any"];
  for (const answer of right) await page.getByRole("button", { name: answer, exact: true }).click();
  for (let i = 0; i < 12; i++) await page.getByRole("button", { name: "Não sei" }).click();

  await expect(page.getByRole("status")).toContainText("A2");
  await page.getByRole("button", { name: "Usar este nível" }).click();
  await expect(page.getByRole("button", { name: "Nível salvo no seu perfil" })).toBeVisible();
  await expect.poll(async () => (await profiles(page)).find((p) => p.id === user.id)?.level).toBe("A2");

  await page.getByRole("link", { name: "Voltar" }).click();
  await expect(page.locator(".stat-value").first()).toHaveText("A2");
});

test("profile: choose the reading voice, remembered on this device", async ({ page, seed }) => {
  await page.addInitScript(() => {
    const voices = [
      { name: "Albert", lang: "en-US", localService: true, default: true, voiceURI: "Albert" },
      { name: "Samantha", lang: "en-US", localService: true, default: false, voiceURI: "Samantha" },
      { name: "Luciana", lang: "pt-BR", localService: true, default: false, voiceURI: "Luciana" },
    ];
    const spoken: string[] = [];
    (window as unknown as { __spoken: string[] }).__spoken = spoken;
    Object.defineProperty(window, "speechSynthesis", {
      configurable: true,
      value: {
        getVoices: () => voices,
        speak: (u: { voice?: { name: string } }) => spoken.push(u.voice?.name ?? ""),
        cancel: () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
      },
    });
    class Utterance {
      lang = "";
      rate = 1;
      voice: unknown = null;
      constructor(public text: string) {}
    }
    Object.defineProperty(window, "SpeechSynthesisUtterance", { configurable: true, value: Utterance });
  });
  await seed("ana@example.com", "Ana");
  await signIn(page, "ana@example.com");
  await page.goto("/perfil");

  const select = page.getByLabel("Voz da leitura em inglês");
  await expect(select.locator("option")).toHaveText(["Automática (a mais natural disponível)", "Samantha (en-US)", "Albert (en-US)"]);
  const spoken = () => page.evaluate(() => (window as unknown as { __spoken: string[] }).__spoken);
  // Automatic picks Samantha over the hoarse Albert.
  await page.getByRole("button", { name: "Ouvir exemplo" }).click();
  await select.selectOption("Albert");
  expect(await spoken()).toEqual(["Samantha", "Albert"]);

  await page.reload();
  await expect(page.getByLabel("Voz da leitura em inglês")).toHaveValue("Albert");
});
