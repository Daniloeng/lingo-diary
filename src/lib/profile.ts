import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import type { Profile } from "./prefs";
import { createClient } from "./supabase/server";

/**
 * The signed-in user and their profile row. Sends signed-out visitors to
 * the login page. Cached for the length of one request.
 */
export const getSession = cache(async () => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data } = await supabase
    .from("profiles")
    .select("id, display_name, ui_lang, theme, level")
    .eq("id", user.id)
    .maybeSingle<Profile>();

  let profile = data;
  if (!profile) {
    // Accounts created before the database trigger existed have no row yet.
    const meta = user.user_metadata ?? {};
    const { data: created } = await supabase
      .from("profiles")
      .upsert({ id: user.id, display_name: meta.full_name ?? meta.name ?? null })
      .select("id, display_name, ui_lang, theme, level")
      .single<Profile>();
    profile = created ?? { id: user.id, display_name: null, ui_lang: null, theme: null, level: null };
  }

  const name = profile.display_name?.trim() || user.email?.split("@")[0] || "";
  return { user, profile, name: name.split(" ")[0], fullName: name };
});
