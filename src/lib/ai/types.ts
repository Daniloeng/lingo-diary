/**
 * App-level AI contract. Features (diary correction, conversation,
 * comprehension feedback) talk only to this interface, so the provider
 * can change without touching them.
 */
export type ChatRole = "system" | "user" | "assistant";

/** A picture sent along with a message, base64 encoded. */
export type ImageInput = { mimeType: string; data: string };

export type ChatMessage = {
  role: ChatRole;
  content: string;
  /** Pictures for models that can see. Providers without vision get the text only. */
  images?: ImageInput[];
};

export type GenerateOptions = {
  /** 0 = focused, 1 = creative. */
  temperature?: number;
  maxTokens?: number;
  /** Ask the model to answer with a JSON object. */
  json?: boolean;
};

export type GenerateResult = {
  text: string;
  provider: string;
  model: string;
};

export interface AIProvider {
  readonly name: string;
  /** True when the provider can look at `images`. */
  readonly vision?: boolean;
  generate(messages: ChatMessage[], options?: GenerateOptions): Promise<GenerateResult>;
}

export class AIError extends Error {
  constructor(
    message: string,
    readonly provider: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = "AIError";
  }

  /** True when the free quota was hit and a fallback provider may help. */
  get isRateLimit() {
    return this.status === 429;
  }
}
