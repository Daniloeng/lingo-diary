/** Daily diary prompts, in simple English so every level can use them. */
export const DIARY_PROMPTS = [
  "What did you do today? Write about the best part of your day.",
  "Describe your morning routine. What do you do first?",
  "Who did you talk to today? What did you talk about?",
  "What did you eat today? Did you like it?",
  "Write about something new you learned this week.",
  "What are your plans for the weekend?",
  "Describe a place you would like to visit and why.",
  "What made you laugh or smile today?",
  "Was today a busy day or a calm day? Explain.",
  "Write about a person who inspires you.",
  "What is a small goal you have for tomorrow?",
  "Describe the weather today and how it made you feel.",
  "What music, film or series did you enjoy recently?",
  "Write about a problem you solved this week.",
];

/** The same prompt all day, a different one each day. */
export function promptFor(isoDate: string) {
  const days = Math.floor(Date.parse(`${isoDate}T00:00:00Z`) / 86_400_000);
  return DIARY_PROMPTS[((days % DIARY_PROMPTS.length) + DIARY_PROMPTS.length) % DIARY_PROMPTS.length];
}
