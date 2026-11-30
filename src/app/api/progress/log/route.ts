import { NextResponse } from "next/server";
import { jsonError, readJson, requireUser } from "@/lib/api";
import { logActivity } from "@/lib/progress-server";

/** Activities that happen only in the browser (finishing a reading, the placement test). */
const KINDS = ["reading", "placement"] as const;

export async function POST(request: Request) {
  const auth = await requireUser();
  if ("response" in auth) return auth.response;
  const body = await readJson(request);
  const kind = KINDS.find((k) => k === body?.kind);
  const ref = typeof body?.ref === "string" ? body.ref.trim().slice(0, 80) : "";
  if (!kind || !ref) return jsonError(400, "invalid_body");
  await logActivity(auth.supabase, auth.user.id, kind, ref);
  return new NextResponse(null, { status: 204 });
}
