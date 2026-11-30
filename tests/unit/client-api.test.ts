import { afterEach, describe, expect, it, vi } from "vitest";
import { api, ApiError, errorText } from "@/lib/client/api";
import { canSpeak, getRecognitionCtor, localIsoDate, speak, stopSpeaking } from "@/lib/client/speech";
import { getDictionary } from "@/lib/i18n/dictionaries";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("api", () => {
  it("sends JSON and reads the answer", async () => {
    const fetch = vi.fn().mockResolvedValue(new Response('{"ok":true}'));
    vi.stubGlobal("fetch", fetch);
    expect(await api("/x", { body: { a: 1 } })).toEqual({ ok: true });
    expect(fetch).toHaveBeenCalledWith("/x", { method: "POST", headers: { "Content-Type": "application/json" }, body: '{"a":1}' });
    await api("/x");
    expect(fetch.mock.calls[1][1]).toEqual({ method: "GET", headers: undefined, body: undefined });
  });

  it("throws the API error code, or 'unknown'", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(new Response('{"error":"nope"}', { status: 400 })).mockResolvedValueOnce(new Response("oops", { status: 500 })));
    await expect(api("/x")).rejects.toMatchObject({ status: 400, code: "nope" });
    await expect(api("/x")).rejects.toMatchObject({ status: 500, code: "unknown" });
  });

  it("turns errors into messages", () => {
    const t = getDictionary("en");
    expect(errorText(t, new ApiError(503, "ai_unavailable"))).toBe(t.aiUnavailable);
    expect(errorText(t, new ApiError(502, "ai_failed"))).toBe(t.aiFailed);
    expect(errorText(t, new ApiError(500, "x"))).toBe(t.genericError);
    expect(errorText(t, new Error("x"))).toBe(t.genericError);
  });
});

describe("speech helpers", () => {
  it("do nothing without browser support", () => {
    expect(getRecognitionCtor()).toBeNull();
    expect(canSpeak()).toBe(false);
    expect(speak("hi")).toBe(false);
    expect(() => stopSpeaking()).not.toThrow();
  });

  it("format the local date", () => {
    expect(localIsoDate(new Date(2026, 0, 5))).toBe("2026-01-05");
  });
});
