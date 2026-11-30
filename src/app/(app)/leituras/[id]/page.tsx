import { notFound } from "next/navigation";
import { findLibraryReading, readingMinutes } from "@/content/readings";
import { getSession } from "@/lib/profile";
import { createClient } from "@/lib/supabase/server";
import type { Reading } from "@/lib/types";
import { Reader } from "./Reader";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function loadReading(id: string): Promise<Reading | null> {
  const fromLibrary = findLibraryReading(id);
  if (fromLibrary) return fromLibrary;
  if (!UUID.test(id)) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("readings")
    .select("id, level, kind, title, body, questions")
    .eq("id", id)
    .maybeSingle();
  return data ? { ...(data as Reading), generated: true, minutes: readingMinutes(data.body) } : null;
}

export default async function ReadingPage({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }] = await Promise.all([params, getSession()]);
  const reading = await loadReading(id);
  if (!reading) notFound();
  return <Reader reading={reading} />;
}
