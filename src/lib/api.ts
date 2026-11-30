import "server-only";
import type { User } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { isLevel } from "./prefs";
import { createClient } from "./supabase/server";
import type { ConversationMessage } from "./types";

type Supabase = Awaited<ReturnType<typeof createClient>>;

export function jsonError(status: number, error: string) {
  return NextResponse.json({ error }, { status });
}

/** The signed-in user for an API route, or a 401 response. */
export async function requireUser(): Promise<{ supabase: Supabase; user: User } | { response: NextResponse }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { response: jsonError(401, "unauthorized") };
  return { supabase, user };
}

/** Parses a JSON body, or returns null when it is not valid JSON. */
export async function readJson<T = Record<string, unknown>>(request: Request): Promise<T | null> {
  try {
    const body = await request.json();
    return body && typeof body === "object" ? (body as T) : null;
  } catch {
    return null;
  }
}

export const isIsoDate = (value: unknown): value is string =>
  typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));

export const MAX_DIARY_LENGTH = 10_000;

/** The study level saved in the profile, or B1. */
export async function profileLevel(supabase: Supabase, userId: string) {
  const { data } = await supabase.from("profiles").select("level").eq("id", userId).maybeSingle();
  return isLevel(data?.level) ? data.level : "B1";
}

export const MAX_CHAT_MESSAGES = 40;
export const MAX_CHAT_MESSAGE_LENGTH = 1000;

/** A conversation sent by the browser, or null when it is not valid. */
export function parseConversation(value: unknown): ConversationMessage[] | null {
  if (!Array.isArray(value) || value.length > MAX_CHAT_MESSAGES) return null;
  const messages: ConversationMessage[] = [];
  for (const m of value) {
    if (!m || (m.role !== "user" && m.role !== "assistant") || typeof m.content !== "string") return null;
    const content = m.content.trim();
    if (!content || content.length > MAX_CHAT_MESSAGE_LENGTH) return null;
    messages.push({ role: m.role, content });
  }
  return messages;
}

/** A conversation topic: trimmed, short, never empty. */
export const parseTopic = (value: unknown) =>
  typeof value === "string" && value.trim() ? value.trim().slice(0, 80) : null;
