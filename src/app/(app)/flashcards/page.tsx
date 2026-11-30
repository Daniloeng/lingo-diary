import { getSession } from "@/lib/profile";
import { createClient } from "@/lib/supabase/server";
import type { VocabularyItem } from "@/lib/types";
import { FlashcardReview } from "./FlashcardReview";

export default async function FlashcardsPage() {
  await getSession();
  const supabase = await createClient();
  const [{ data: due }, { count }] = await Promise.all([
    supabase
      .from("vocabulary")
      .select("id, term, translation, meaning, ipa, example, source, created_at")
      .lte("due_at", new Date().toISOString())
      .order("due_at", { ascending: true })
      .limit(30),
    supabase.from("vocabulary").select("id", { count: "exact", head: true }),
  ]);
  return <FlashcardReview cards={(due ?? []) as VocabularyItem[]} total={count ?? 0} />;
}
