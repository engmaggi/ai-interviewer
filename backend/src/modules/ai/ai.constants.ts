export const AI_CONFIG = {
  model: "openai/gpt-oss-120b",
  temperature: 0.4,
  // gpt-oss is a reasoning model: its hidden reasoning counts towards this limit, so
  // leave headroom (and keep the effort low) or the visible answer can come back empty.
  maxCompletionTokens: 2048,
  reasoningEffort: "low",
  // The frontend's rewrite proxy gives up after 30s and the last step makes two calls.
  // No SDK retries: they may sleep for up to a minute. The UI lets the user retry.
  timeoutMs: 12_000,
  maxRetries: 0,
} as const;
