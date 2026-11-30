import "server-only";
import { createGeminiProvider } from "./gemini";
import { createGroqProvider } from "./groq";
import { AIError, type AIProvider, type ChatMessage, type GenerateOptions } from "./types";

export * from "./types";

/**
 * The providers that have a key set, in order of preference.
 * AI_PROVIDER picks the first one; the others are fallbacks when the
 * free quota runs out. Keys stay on the server and never reach the browser.
 */
function configuredProviders(): AIProvider[] {
  const all: Record<string, () => AIProvider | null> = {
    gemini: () => (process.env.GEMINI_API_KEY ? createGeminiProvider(process.env.GEMINI_API_KEY) : null),
    groq: () => (process.env.GROQ_API_KEY ? createGroqProvider(process.env.GROQ_API_KEY) : null),
  };
  // Groq answers in about a second, so it goes first when it has a key.
  const preferred = (process.env.AI_PROVIDER || (process.env.GROQ_API_KEY ? "groq" : "gemini")).toLowerCase();
  const order = [preferred, ...Object.keys(all).filter((k) => k !== preferred)];
  return order.map((k) => all[k]?.()).filter((p): p is AIProvider => Boolean(p));
}

export function isAIConfigured() {
  return configuredProviders().length > 0;
}

/** Sends messages to the preferred AI, falling back to the next one on a quota error. */
export async function generate(messages: ChatMessage[], options?: GenerateOptions) {
  const configured = configuredProviders();
  // A message with a picture goes to a provider that can see it first; the others still get the text.
  const providers = messages.some((m) => m.images?.length)
    ? [...configured.filter((p) => p.vision), ...configured.filter((p) => !p.vision)]
    : configured;
  if (!providers.length) throw new AIError("No AI provider configured", "none");

  let lastError: unknown;
  for (const provider of providers) {
    try {
      return await provider.generate(messages, options);
    } catch (error) {
      lastError = error;
      console.error(`[ai] ${provider.name} failed:`, error instanceof Error ? error.message : error);
      if (!(error instanceof AIError && (error.isRateLimit || (error.status ?? 0) >= 500))) throw error;
    }
  }
  throw lastError;
}

/** Writes why an AI feature failed to the server logs (Vercel > Logs). Never logs keys. */
export function logAIFailure(feature: string, error: unknown) {
  console.error(`[ai] ${feature} failed:`, error instanceof Error ? error.message : error);
}
