import type { Dictionary } from "../i18n/dictionaries";

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
  ) {
    super(code);
  }
}

/** Calls the app API with JSON. Returns the parsed body or throws with the API error code. */
export async function api<T>(url: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const response = await fetch(url, {
    method: init.method ?? (init.body === undefined ? "GET" : "POST"),
    headers: init.body === undefined ? undefined : { "Content-Type": "application/json" },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
  if (response.status === 204) return undefined as T;
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new ApiError(response.status, (data as { error?: string }).error ?? "unknown");
  return data as T;
}

/** A message for the person, in their language, for an API failure. */
export function errorText(t: Dictionary, error: unknown) {
  if (error instanceof ApiError) {
    if (error.code === "ai_unavailable") return t.aiUnavailable;
    if (error.code === "ai_failed") return t.aiFailed;
  }
  return t.genericError;
}
