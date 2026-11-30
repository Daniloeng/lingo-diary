import { AIError, type AIProvider, type ChatMessage, type GenerateOptions } from "./types";

const DEFAULT_MODEL = "gemini-2.5-flash";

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
            },
          }),
        },
      );

      if (!res.ok) throw new AIError(`Gemini request failed: ${res.status}`, "gemini", res.status);
      const data = await res.json();
      const text: string =
        data?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? "").join("") ?? "";
      return { text, provider: "gemini", model };
    },
  };
}
