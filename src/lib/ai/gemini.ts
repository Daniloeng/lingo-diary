import { AIError, type AIProvider, type ChatMessage, type GenerateOptions } from "./types";

/**
 * Google retires old models for new keys ("no longer available to new users"),
 * and busy models answer 503, so the app tries its default first and then the
 * always-current Flash and Flash-Lite aliases.
 * GEMINI_MODEL in the environment overrides the first one.
 */
const DEFAULT_MODEL = "gemini-3.8-flash";
const FALLBACK_MODELS = ["gemini-flash-latest", "gemini-flash-lite-latest"];

/**
 * Gemini models think before answering, and those hidden tokens count against
 * maxOutputTokens: with small limits the answer came back cut off or empty.
 * 2.5 Flash can turn thinking off; newer models get the lowest level.
 */
export function thinkingFor(model: string) {
  if (/^gemini-2\.5-flash/.test(model)) return { thinkingBudget: 0 };
  if (/^gemini-[3-9]/.test(model)) return { thinkingLevel: "low" };
  return null;
}

/** Room for hidden thinking tokens on top of the answer itself. */
const THINKING_ROOM = { controlled: 1024, unknown: 4096 };

/**
 * Worth trying the next model: retired (404), a setting it rejects (400), or
 * busy (429 quota, 5xx "high demand"). Each model has its own free quota.
 */
const shouldTryNext = (status: number) => status === 400 || status === 404 || status === 429 || status >= 500;

/** Google Gemini API (free tier available at aistudio.google.com). */
export function createGeminiProvider(apiKey: string, model = process.env.GEMINI_MODEL || DEFAULT_MODEL): AIProvider {
  const models = [model, ...FALLBACK_MODELS.filter((m) => m !== model)];

  async function call(name: string, messages: ChatMessage[], options: GenerateOptions) {
    const system = messages.filter((m) => m.role === "system").map((m) => m.content).join("\n\n");
    const contents = messages
      .filter((m) => m.role !== "system")
      .map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] }));
    const thinking = thinkingFor(name);

    return fetch(
      `${process.env.GEMINI_BASE_URL || "https://generativelanguage.googleapis.com"}/v1beta/models/${name}:generateContent`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        body: JSON.stringify({
          ...(system ? { systemInstruction: { parts: [{ text: system }] } } : {}),
          contents,
          generationConfig: {
            temperature: options.temperature ?? 0.4,
            maxOutputTokens:
              (options.maxTokens ?? 1024) + (thinking && "thinkingBudget" in thinking ? 0 : thinking ? THINKING_ROOM.controlled : THINKING_ROOM.unknown),
            ...(options.json ? { responseMimeType: "application/json" } : {}),
            ...(thinking ? { thinkingConfig: thinking } : {}),
          },
        }),
      },
    );
  }

  return {
    name: "gemini",
    async generate(messages: ChatMessage[], options: GenerateOptions = {}) {
      for (const [i, name] of models.entries()) {
        const res = await call(name, messages, options);
        if (!res.ok) {
          const detail = (await res.text().catch(() => "")).slice(0, 300);
          if (i < models.length - 1 && shouldTryNext(res.status)) {
            console.error(`[ai] gemini ${name} failed (${res.status}), trying ${models[i + 1]}:`, detail);
            continue;
          }
          throw new AIError(`Gemini ${name} request failed: ${res.status} ${detail}`.trim(), "gemini", res.status);
        }
        const data = await res.json();
        const candidate = data?.candidates?.[0];
        const text: string = candidate?.content?.parts?.map((p: { text?: string }) => p.text ?? "").join("") ?? "";
        if (!text.trim()) {
          const reason = candidate?.finishReason ?? data?.promptFeedback?.blockReason ?? "unknown";
          throw new AIError(`Gemini ${name} returned no text (${reason})`, "gemini");
        }
        return { text, provider: "gemini", model: name };
      }
      /* c8 ignore next */
      throw new AIError("No Gemini model available", "gemini");
    },
  };
}
