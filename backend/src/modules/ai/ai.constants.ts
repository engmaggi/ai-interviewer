export const AI_CONFIG = {
  provider: "groq",
  model: "openai/gpt-oss-120b",
  temperature: 0.4,
  maxTokens: 1024,
} as const;

/** How many follow-up questions the interviewer asks per original question. */
export const MAX_FOLLOW_UPS = 3;
