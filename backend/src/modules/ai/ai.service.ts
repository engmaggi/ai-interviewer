import Groq from "groq-sdk";
import { AI_CONFIG } from "./ai.constants";

const groq = new Groq({
  apiKey: process.env.GROQ_API_KEY,
});

export type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

export type GenerateReplyOptions = {
  /** Overrides AI_CONFIG.maxTokens (reasoning tokens count toward it). */
  maxTokens?: number;
  /** Ask the model for a single JSON object. */
  json?: boolean;
};

export const aiService = {
  async generateReply(
    systemPrompt: string,
    messages: ChatMessage[],
    options: GenerateReplyOptions = {},
  ) {
    const completion = await groq.chat.completions.create({
      model: AI_CONFIG.model,
      temperature: AI_CONFIG.temperature,
      max_tokens: options.maxTokens ?? AI_CONFIG.maxTokens,
      ...(options.json ? { response_format: { type: "json_object" as const } } : {}),
      messages: [{ role: "system", content: systemPrompt }, ...messages],
    });

    return completion.choices[0]?.message?.content?.trim() ?? "";
  },
};
