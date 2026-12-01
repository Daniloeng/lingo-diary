import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createGeminiProvider, resetBusyModels, thinkingFor } from "@/lib/ai/gemini";
import { createGroqProvider } from "@/lib/ai/groq";
import { AIError, generate, isAIConfigured } from "@/lib/ai";

const fetchMock = vi.fn();

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });
}

const geminiOk = (text: string) => jsonResponse({ candidates: [{ content: { parts: [{ text }] } }] });
const groqOk = (text: string) => jsonResponse({ choices: [{ message: { content: text } }] });

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  resetBusyModels();
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  fetchMock.mockReset();
});

const messages = [
  { role: "system" as const, content: "You are a teacher." },
  { role: "user" as const, content: "Hi" },
  { role: "assistant" as const, content: "Hello!" },
  { role: "user" as const, content: "Correct: I go yesterday" },
];

describe("Gemini provider", () => {
  it("sends the system prompt apart and maps roles", async () => {
    fetchMock.mockResolvedValue(geminiOk("I went yesterday"));
    const result = await createGeminiProvider("key", "gemini-test").generate(messages, {
      temperature: 0.1,
      maxTokens: 50,
      json: true,
    });

    expect(result).toEqual({ text: "I went yesterday", provider: "gemini", model: "gemini-test" });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toContain("models/gemini-test:generateContent");
    expect(init.headers["x-goog-api-key"]).toBe("key");
    const body = JSON.parse(init.body);
    expect(body.systemInstruction.parts[0].text).toBe("You are a teacher.");
    expect(body.contents.map((c: { role: string }) => c.role)).toEqual(["user", "model", "user"]);
    // Unknown model: no thinking setting, extra room for hidden thinking tokens.
    expect(body.generationConfig).toEqual({ temperature: 0.1, maxOutputTokens: 50 + 4096, responseMimeType: "application/json" });
  });

  it("uses the fast Flash-Lite alias by default, with room for hidden thinking", async () => {
    fetchMock.mockResolvedValue(geminiOk("hi"));
    const result = await createGeminiProvider("key").generate([{ role: "user", content: "x" }]);
    expect(result.text).toBe("hi");
    expect(result.model).toBe("gemini-flash-lite-latest");
    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body.systemInstruction).toBeUndefined();
    expect(body.generationConfig).toEqual({ temperature: 0.4, maxOutputTokens: 1024 + 4096 });
  });

  it("asks Gemini 3+ models for low thinking", async () => {
    expect(thinkingFor("gemini-3.8-flash")).toEqual({ thinkingLevel: "low" });
    fetchMock.mockResolvedValue(geminiOk("hi"));
    await createGeminiProvider("key", "gemini-3.8-flash").generate([{ role: "user", content: "x" }]);
    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body.generationConfig).toEqual({ temperature: 0.4, maxOutputTokens: 2048, thinkingConfig: { thinkingLevel: "low" } });
  });

  it("gives up on a slow model, tries the next and skips it for a while", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const timeout = Object.assign(new Error("slow"), { name: "TimeoutError" });
    fetchMock.mockRejectedValueOnce(timeout).mockResolvedValueOnce(geminiOk("from flash"));
    const provider = createGeminiProvider("key");
    expect((await provider.generate(messages)).model).toBe("gemini-flash-latest");

    fetchMock.mockClear();
    fetchMock.mockResolvedValueOnce(geminiOk("again"));
    expect((await provider.generate(messages)).model).toBe("gemini-flash-latest");
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // When the last model times out too, the error says so.
    resetBusyModels();
    fetchMock.mockReset();
    fetchMock.mockRejectedValue(timeout);
    const error = await createGeminiProvider("key", "gemini-flash-latest").generate(messages).catch((e) => e);
    expect(error).toMatchObject({ status: 504, message: expect.stringContaining("timed out") });

    // Other network errors are not hidden.
    resetBusyModels();
    fetchMock.mockReset();
    fetchMock.mockRejectedValue(new TypeError("offline"));
    await expect(createGeminiProvider("key").generate(messages)).rejects.toThrow("offline");
    spy.mockRestore();
  });

  it("tries every model again when all were busy a moment ago", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    fetchMock.mockImplementation(async () => jsonResponse({}, 503));
    await createGeminiProvider("key").generate(messages).catch(() => {});
    expect(fetchMock).toHaveBeenCalledTimes(3);
    fetchMock.mockReset();
    fetchMock.mockResolvedValue(geminiOk("back"));
    expect((await createGeminiProvider("key").generate(messages)).model).toBe("gemini-flash-lite-latest");
    spy.mockRestore();
  });

  it("turns thinking off on 2.5 Flash and honours GEMINI_MODEL", async () => {
    vi.stubEnv("GEMINI_MODEL", "gemini-2.5-flash");
    fetchMock.mockResolvedValue(geminiOk("hi"));
    const result = await createGeminiProvider("key").generate([{ role: "user", content: "x" }], { maxTokens: 300 });
    expect(result.model).toBe("gemini-2.5-flash");
    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body.generationConfig).toEqual({ temperature: 0.4, maxOutputTokens: 300, thinkingConfig: { thinkingBudget: 0 } });
  });

  it("moves to the current Flash alias when the model was retired", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ error: { message: "This model is no longer available to new users" } }, 404))
      .mockResolvedValueOnce(geminiOk("from alias"));
    const result = await createGeminiProvider("key", "gemini-2.5-flash").generate([{ role: "user", content: "x" }]);
    expect(result).toEqual({ text: "from alias", provider: "gemini", model: "gemini-flash-latest" });
    expect(fetchMock.mock.calls[1][0]).toContain("models/gemini-flash-latest:generateContent");
    expect(JSON.parse(fetchMock.mock.calls[1][1].body).generationConfig.thinkingConfig).toBeUndefined();
    expect(spy).toHaveBeenCalledWith(expect.stringContaining("trying gemini-flash-latest"), expect.stringContaining("no longer"));
    spy.mockRestore();
  });

  it("tries Flash and Flash-Lite when the model is busy (503), without repeating a model", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ error: { message: "high demand" } }, 503))
      .mockResolvedValueOnce(jsonResponse({}, 429))
      .mockResolvedValueOnce(geminiOk("from lite"));
    const result = await createGeminiProvider("key").generate(messages);
    expect(result.model).toBe("gemini-3.8-flash");
    expect(fetchMock.mock.calls.map(([url]) => String(url).match(/models\/([^:]+)/)?.[1])).toEqual([
      "gemini-flash-lite-latest",
      "gemini-flash-latest",
      "gemini-3.8-flash",
    ]);

    resetBusyModels();
    fetchMock.mockReset();
    fetchMock.mockImplementation(async () => jsonResponse({}, 503));
    const error = await createGeminiProvider("key", "gemini-flash-latest").generate(messages).catch((e) => e);
    expect(error.status).toBe(503);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    fetchMock.mockReset();
    fetchMock.mockImplementation(async () => jsonResponse({}, 401));
    expect((await createGeminiProvider("key").generate(messages).catch((e) => e)).status).toBe(401);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    spy.mockRestore();
  });

  it("throws when the answer has no text, with the finish reason", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ candidates: [{ finishReason: "MAX_TOKENS", content: { parts: [] } }] }));
    const error = await createGeminiProvider("key").generate([{ role: "user", content: "x" }]).catch((e) => e);
    expect(error).toBeInstanceOf(AIError);
    expect(error.message).toContain("MAX_TOKENS");

    fetchMock.mockResolvedValue(jsonResponse({ promptFeedback: { blockReason: "SAFETY" } }));
    expect((await createGeminiProvider("key").generate([{ role: "user", content: "x" }]).catch((e) => e)).message).toContain(
      "SAFETY",
    );

    fetchMock.mockResolvedValue(jsonResponse({}));
    expect((await createGeminiProvider("key").generate([{ role: "user", content: "x" }]).catch((e) => e)).message).toContain(
      "unknown",
    );
  });

  it("puts the error detail from Gemini in the message", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    fetchMock.mockImplementation(async () => jsonResponse({ error: { message: "API key not valid" } }, 400));
    const error = await createGeminiProvider("key").generate(messages).catch((e) => e);
    spy.mockRestore();
    expect(error.status).toBe(400);
    expect(error.message).toContain("API key not valid");
  });

  it("joins parts and tolerates parts without text", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ candidates: [{ content: { parts: [{ text: "a" }, {}, { text: "b" }] } }] }));
    const result = await createGeminiProvider("key").generate([{ role: "user", content: "x" }]);
    expect(result.text).toBe("ab");
  });

  it("throws an AIError with the status", async () => {
    fetchMock.mockResolvedValue(jsonResponse({}, 429));
    const error = await createGeminiProvider("key").generate(messages).catch((e) => e);
    expect(error).toBeInstanceOf(AIError);
    expect(error.status).toBe(429);
    expect(error.isRateLimit).toBe(true);
    expect(error.provider).toBe("gemini");
  });
});

describe("pictures", () => {
  const image = { mimeType: "image/jpeg", data: "QUJD" };
  const withImage = [
    { role: "system" as const, content: "Describe check." },
    { role: "user" as const, content: "A cat.", images: [image] },
  ];

  it("Gemini gets the picture as inline data next to the text", async () => {
    fetchMock.mockResolvedValue(geminiOk("ok"));
    const provider = createGeminiProvider("key", "gemini-test");
    expect(provider.vision).toBe(true);
    await provider.generate(withImage);
    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body.contents[0].parts).toEqual([{ text: "A cat." }, { inlineData: { mimeType: "image/jpeg", data: "QUJD" } }]);
  });

  it("Groq gets the text only", async () => {
    fetchMock.mockResolvedValue(groqOk("ok"));
    const provider = createGroqProvider("gk");
    expect(provider.vision).toBeFalsy();
    await provider.generate(withImage);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).messages[1]).toEqual({ role: "user", content: "A cat." });
  });

  it("generate() sends a picture to Gemini first even when Groq is preferred, then falls back to Groq", async () => {
    vi.stubEnv("GEMINI_API_KEY", "g");
    vi.stubEnv("GROQ_API_KEY", "q");
    vi.stubEnv("AI_PROVIDER", "");
    vi.stubEnv("GEMINI_MODEL", "gemini-test");
    vi.spyOn(console, "error").mockImplementation(() => {});
    fetchMock.mockResolvedValueOnce(geminiOk("seen"));
    expect((await generate(withImage)).provider).toBe("gemini");

    resetBusyModels();
    fetchMock.mockReset();
    fetchMock.mockImplementation(async (url: string) => (url.includes("groq") ? groqOk("text only") : jsonResponse({}, 503)));
    expect((await generate(withImage)).provider).toBe("groq");
  });
});

describe("Groq provider", () => {
  it("sends an OpenAI-style request", async () => {
    fetchMock.mockResolvedValue(groqOk("ok"));
    const result = await createGroqProvider("gk", "llama-test").generate(messages, { json: true, temperature: 0, maxTokens: 10 });
    expect(result).toEqual({ text: "ok", provider: "groq", model: "llama-test" });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.groq.com/openai/v1/chat/completions");
    expect(init.headers.Authorization).toBe("Bearer gk");
    const body = JSON.parse(init.body);
    expect(body).toMatchObject({ model: "llama-test", temperature: 0, max_tokens: 10, response_format: { type: "json_object" } });
    expect(body.messages).toHaveLength(4);
  });

  it("uses defaults and an empty answer", async () => {
    fetchMock.mockResolvedValue(jsonResponse({}));
    const result = await createGroqProvider("gk").generate([{ role: "user", content: "x" }]);
    expect(result.text).toBe("");
    expect(result.model).toBe("llama-3.3-70b-versatile");
    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body.response_format).toBeUndefined();
    expect(body.temperature).toBe(0.4);
  });

  it("throws an AIError on failure", async () => {
    fetchMock.mockResolvedValue(jsonResponse({}, 401));
    const error = await createGroqProvider("gk").generate(messages).catch((e) => e);
    expect(error).toBeInstanceOf(AIError);
    expect(error.isRateLimit).toBe(false);
  });
});

describe("generate()", () => {
  it("reports when no provider is configured", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    vi.stubEnv("GROQ_API_KEY", "");
    expect(isAIConfigured()).toBe(false);
    await expect(generate(messages)).rejects.toThrow("No AI provider configured");
  });

  it("uses Gemini when it is the only key", async () => {
    vi.stubEnv("GEMINI_API_KEY", "g");
    vi.stubEnv("GROQ_API_KEY", "");
    vi.stubEnv("AI_PROVIDER", "");
    fetchMock.mockResolvedValue(geminiOk("from gemini"));
    expect(isAIConfigured()).toBe(true);
    expect((await generate(messages)).provider).toBe("gemini");
  });

  it("puts the faster Groq first when it has a key", async () => {
    vi.stubEnv("GEMINI_API_KEY", "g");
    vi.stubEnv("GROQ_API_KEY", "q");
    vi.stubEnv("AI_PROVIDER", "");
    fetchMock.mockResolvedValue(groqOk("from groq"));
    expect((await generate(messages)).provider).toBe("groq");
  });

  it("honours AI_PROVIDER", async () => {
    vi.stubEnv("GEMINI_API_KEY", "g");
    vi.stubEnv("GROQ_API_KEY", "q");
    vi.stubEnv("AI_PROVIDER", "GROQ");
    fetchMock.mockResolvedValue(groqOk("from groq"));
    expect((await generate(messages)).provider).toBe("groq");
  });

  it("falls back to the next provider when the free quota runs out", async () => {
    vi.stubEnv("GEMINI_API_KEY", "g");
    vi.stubEnv("GROQ_API_KEY", "q");
    vi.stubEnv("AI_PROVIDER", "gemini");
    vi.spyOn(console, "error").mockImplementation(() => {});
    fetchMock.mockImplementation(async (url: string) => (url.includes("groq") ? groqOk("backup") : jsonResponse({}, 429)));
    const result = await generate(messages);
    expect(result).toMatchObject({ provider: "groq", text: "backup" });
  });

  it("falls back on a server error too", async () => {
    vi.stubEnv("GEMINI_API_KEY", "g");
    vi.stubEnv("GROQ_API_KEY", "q");
    vi.stubEnv("AI_PROVIDER", "gemini");
    vi.spyOn(console, "error").mockImplementation(() => {});
    fetchMock.mockImplementation(async (url: string) => (url.includes("groq") ? groqOk("backup") : jsonResponse({}, 503)));
    expect((await generate(messages)).provider).toBe("groq");
  });

  it("does not hide other errors", async () => {
    vi.stubEnv("GEMINI_API_KEY", "g");
    vi.stubEnv("GROQ_API_KEY", "q");
    vi.stubEnv("AI_PROVIDER", "gemini");
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    fetchMock.mockImplementation(async () => jsonResponse({}, 400));
    await expect(generate(messages)).rejects.toMatchObject({ status: 400 });
    spy.mockRestore();
    // Every Gemini model is tried, but Groq is not: a bad request is not a quota problem.
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock.mock.calls.every(([url]) => String(url).includes("generativelanguage"))).toBe(true);
  });

  it("throws the last error when every provider fails", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    vi.stubEnv("GROQ_API_KEY", "q");
    fetchMock.mockResolvedValue(jsonResponse({}, 429));
    await expect(generate(messages)).rejects.toMatchObject({ provider: "groq", status: 429 });
  });

  it("rethrows network errors", async () => {
    vi.stubEnv("GEMINI_API_KEY", "g");
    vi.stubEnv("GROQ_API_KEY", "");
    fetchMock.mockRejectedValue(new TypeError("network down"));
    await expect(generate(messages)).rejects.toThrow("network down");
  });
});

describe("logAIFailure()", () => {
  it("logs the error message, or the raw value", async () => {
    const { logAIFailure } = await import("@/lib/ai");
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    logAIFailure("readings/generate", new Error("Gemini request failed: 403"));
    logAIFailure("lookup", "boom");
    expect(spy).toHaveBeenCalledWith("[ai] readings/generate failed:", "Gemini request failed: 403");
    expect(spy).toHaveBeenCalledWith("[ai] lookup failed:", "boom");
    spy.mockRestore();
  });
});
