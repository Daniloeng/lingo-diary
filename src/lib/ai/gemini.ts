import { AIError, type AIProvider, type ChatMessage, type GenerateOptions } from "./types";

const DEFAULT_MODEL = "gemini-2.5-flash";

/**
 * Gemini 2.5 Flash "thinks" before answering by default, and those hidden
 * tokens count against maxOutputTokens. With our small limits the answer was
 * cut off (or empty), so thinking is turned off for the Flash models.
 */
const canSkipThinking = (model: string) => /^gemini-2\.5-flash/.test(model);

/** Google Gemini API (free tier available at aistudio.google.com). */
export function createGeminiProvider(apiKey: string, model = process.env.GEMINI_MODEL || DEFAULT_MODEL): AIProvider {
  return {
    name: "gemini",
    async generate(messages: ChatMessage[], options: GenerateOptions = {}) {
      const system = messages.filter((m) => m.role === "system").map((m) => m.content).join("\n\n");
      const contents = messages
        .filter((m) => m.role !== "system")
        .map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] }));

      const res = await fetch(
        `${process.env.GEMINI_BASE_URL || "https://generativelanguage.googleapis.com"}/v1beta/models/${model}:generateContent`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
          body: JSON.stringify({
            ...(system ? { systemInstruction: { parts: [{ text: system }] } } : {}),
            contents,
            generationConfig: {
              temperature: options.temperature ?? 0.4,
              maxOutputTokens: options.maxTokens ?? 1024,
              ...(options.json ? { responseMimeType: "application/json" } : {}),
              ...(canSkipThinking(model) ? { thinkingConfig: { thinkingBudget: 0 } } : {}),
            },
          }),
        },
      );

      if (!res.ok) {
        const detail = (await res.text().catch(() => "")).slice(0, 300);
        throw new AIError(`Gemini request failed: ${res.status} ${detail}`.trim(), "gemini", res.status);
      }
      const data = await res.json();
      const candidate = data?.candidates?.[0];
      const text: string = candidate?.content?.parts?.map((p: { text?: string }) => p.text ?? "").join("") ?? "";
      if (!text.trim()) {
        const reason = candidate?.finishReason ?? data?.promptFeedback?.blockReason ?? "unknown";
        throw new AIError(`Gemini returned no text (${reason})`, "gemini");
      }
      return { text, provider: "gemini", model };
    },
  };
}
