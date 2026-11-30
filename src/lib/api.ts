import "server-only";
import type { User } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { createClient } from "./supabase/server";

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
