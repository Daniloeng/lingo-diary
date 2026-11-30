import { NextResponse } from "next/server";
import { jsonError, requireUser } from "@/lib/api";

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireUser();
  if ("response" in auth) return auth.response;
  const { id } = await params;
  const { error } = await auth.supabase.from("vocabulary").delete().eq("id", id);
  if (error) return jsonError(500, "delete_failed");
  return new NextResponse(null, { status: 204 });
}
