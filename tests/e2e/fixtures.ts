import { test as base, expect, type Page } from "@playwright/test";

export const SUPABASE = "http://127.0.0.1:54321";
export const PASSWORD = "secret123";

export const test = base.extend<{
  resetSupabase: void;
  seed: (email: string, fullName?: string) => Promise<{ id: string }>;
}>({
  // Runs before every test: each one starts with an empty fake Supabase.
  resetSupabase: [
    async ({ request }, provide) => {
      await request.post(`${SUPABASE}/__reset`);
      await provide();
    },
    { auto: true },
  ],
  seed: async ({ request }, provide) => {
    await provide(async (email, fullName) => {
      const res = await request.post(`${SUPABASE}/__seed`, { data: { email, fullName: fullName ?? null } });
      return res.json();
    });
  },
});

export async function profiles(page: Page) {
  const res = await page.request.get(`${SUPABASE}/__profiles`);
  return (await res.json()) as Array<Record<string, string | null>>;
}

export async function tables(page: Page) {
  const res = await page.request.get(`${SUPABASE}/__tables`);
  return (await res.json()) as Record<"diary_entries" | "vocabulary" | "readings" | "listening_attempts" | "describe_attempts" | "conversations" | "study_log", Array<Record<string, unknown>>>;
}

export async function addRows(page: Page, table: string, rows: Array<Record<string, unknown>>) {
  await page.request.post(`${SUPABASE}/__rows`, { data: { table, rows } });
}

export async function signIn(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill(PASSWORD);
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page).toHaveURL("/");
}

export { expect };
