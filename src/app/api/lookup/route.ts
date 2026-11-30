import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { isAIConfigured, logAIFailure } from "@/lib/ai";
import { lookupWordWithAI } from "@/lib/ai/features";
import { jsonError, readJson, requireUser } from "@/lib/api";
import { lookupWordFree } from "@/lib/dictionary";
import { LANG_COOKIE, parseLocale } from "@/lib/prefs";

/** Meaning of a word tapped in a text: AI when available, free dictionary otherwise. */
export async function POST(request: Request) {
  const auth = await requireUser();
  if ("response" in auth) return auth.response;

  const body = await readJson(request);
  const word = typeof body?.word === "string" ? body.word.trim().slice(0, 60) : "";
  if (!word || !/^[\p{L}'’-]+$/u.test(word)) return jsonError(400, "invalid_word");
  const sentence = typeof body?.sentence === "string" ? body.sentence.slice(0, 500) : word;
  const locale = parseLocale((await cookies()).get(LANG_COOKIE)?.value);

  if (isAIConfigured()) {
    try {
      return NextResponse.json(await lookupWordWithAI(word, sentence, locale));
    } catch (error) {
      logAIFailure("lookup", error);
      // Falls through to the free dictionary.
    }
  }
  return NextResponse.json(await lookupWordFree(word.toLowerCase()));
}
