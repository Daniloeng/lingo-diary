import { AIError, type AIProvider, type ChatMessage, type GenerateOptions } from "./types";

const DEFAULT_MODEL = "llama-3.3-70b-versatile";

/** Groq API, OpenAI-compatible, with Llama models (free tier at console.groq.com). */
export function createGroqProvider(apiKey: string, model = process.env.GROQ_MODEL || DEFAULT_MODEL): AIProvider {
  return {
    name: "groq",
    async generate(messages: ChatMessage[], options: GenerateOptions = {}) {
      const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({
          model,
          // Text only: the Llama chat models used here cannot see pictures.
          messages: messages.map(({ role, content }) => ({ role, content })),
          temperature: options.temperature ?? 0.4,
          max_tokens: options.maxTokens ?? 1024,
          ...(options.json ? { response_format: { type: "json_object" } } : {}),
        }),
      });

      if (!res.ok) throw new AIError(`Groq request failed: ${res.status}`, "groq", res.status);
      const data = await res.json();
      return { text: data?.choices?.[0]?.message?.content ?? "", provider: "groq", model };
    },
  };
}
