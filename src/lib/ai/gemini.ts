import { AIError, type AIProvider, type ChatMessage, type GenerateOptions } from "./types";

/**
 * Flash-Lite answers fastest and is plenty for learner-level texts, so it goes
 * first; the bigger Flash models are fallbacks. Aliases follow Google's current
 * models, so retired names ("no longer available to new users") stop mattering.
 * GEMINI_MODEL in the environment overrides the first one.
 */
const DEFAULT_MODEL = "gemini-flash-lite-latest";
const FALLBACK_MODELS = ["gemini-flash-latest", "gemini-3.8-flash"];

/** A busy model can take 30s+ to say so; give up sooner and try the next. */
const MODEL_TIMEOUT_MS = 15_000;
/** After a model says it is busy, skip it for a while instead of waiting on it again. */
const BUSY_FOR_MS = 2 * 60_000;
const busyUntil = new Map<string, number>();

export function resetBusyModels() {
  busyUntil.clear();
}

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
const shouldTryNext = (status: number) => status === 400 || status === 404 || isBusy(status);
const isBusy = (status: number) => status === 429 || status >= 500;

/** Google Gemini API (free tier available at aistudio.google.com). */
export function createGeminiProvider(apiKey: string, model = process.env.GEMINI_MODEL || DEFAULT_MODEL): AIProvider {
  const allModels = [model, ...FALLBACK_MODELS.filter((m) => m !== model)];

  async function call(name: string, messages: ChatMessage[], options: GenerateOptions) {
    const system = messages.filter((m) => m.role === "system").map((m) => m.content).join("\n\n");
    const contents = messages
      .filter((m) => m.role !== "system")
      .map((m) => ({
        role: m.role === "assistant" ? "model" : "user",
        parts: [{ text: m.content }, ...(m.images ?? []).map((img) => ({ inlineData: { mimeType: img.mimeType, data: img.data } }))],
      }));
    const thinking = thinkingFor(name);

    return fetch(
      `${process.env.GEMINI_BASE_URL || "https://generativelanguage.googleapis.com"}/v1beta/models/${name}:generateContent`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        signal: AbortSignal.timeout(MODEL_TIMEOUT_MS),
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
    vision: true,
    async generate(messages: ChatMessage[], options: GenerateOptions = {}) {
      const now = Date.now();
      const ready = allModels.filter((m) => (busyUntil.get(m) ?? 0) <= now);
      // If every model was busy a moment ago, try them all again anyway.
      const models = ready.length ? ready : allModels;
      for (const [i, name] of models.entries()) {
        let res: Response;
        try {
          res = await call(name, messages, options);
        } catch (error) {
          if (!(error instanceof Error && error.name === "TimeoutError")) throw error;
          busyUntil.set(name, Date.now() + BUSY_FOR_MS);
          if (i < models.length - 1) {
            console.error(`[ai] gemini ${name} timed out, trying ${models[i + 1]}`);
            continue;
          }
          throw new AIError(`Gemini ${name} timed out`, "gemini", 504);
        }
        if (!res.ok) {
          const detail = (await res.text().catch(() => "")).slice(0, 300);
          if (isBusy(res.status)) busyUntil.set(name, Date.now() + BUSY_FOR_MS);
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
