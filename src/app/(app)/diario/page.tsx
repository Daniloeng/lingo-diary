import { isIsoDate } from "@/lib/api";
import { getSession } from "@/lib/profile";
import { createClient } from "@/lib/supabase/server";
import type { DiaryEntry } from "@/lib/types";
import { DiaryView } from "./DiaryView";

export default async function DiaryPage({ searchParams }: { searchParams: Promise<{ data?: string | string[] }> }) {
  const [{ data }] = await Promise.all([searchParams, getSession()]);
  const supabase = await createClient();
  const { data: entries } = await supabase
    .from("diary_entries")
    .select("id, entry_date, content, feedback, updated_at")
    .order("entry_date", { ascending: false })
    .limit(60);

  return <DiaryView entries={(entries ?? []) as DiaryEntry[]} date={isIsoDate(data) ? data : null} />;
}
