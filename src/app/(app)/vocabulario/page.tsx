import { getSession } from "@/lib/profile";
import { createClient } from "@/lib/supabase/server";
import type { VocabularyItem } from "@/lib/types";
import { VocabularyList } from "./VocabularyList";

export default async function VocabularyPage() {
  await getSession();
  const supabase = await createClient();
  const { data } = await supabase
    .from("vocabulary")
    .select("id, term, translation, meaning, ipa, example, source, created_at")
    .order("created_at", { ascending: false });
  return <VocabularyList initial={(data ?? []) as VocabularyItem[]} />;
}
