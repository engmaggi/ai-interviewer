import Groq from "groq-sdk";
import { AI_CONFIG } from "./ai.constants";

const groq = new Groq({
  apiKey: process.env.GROQ_API_KEY,
});

export type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

export const aiService = {
  async generateReply(systemPrompt: string, messages: ChatMessage[]) {
    const completion = await groq.chat.completions.create({
      model: AI_CONFIG.model,
      temperature: AI_CONFIG.temperature,
      max_tokens: AI_CONFIG.maxTokens,
      messages: [{ role: "system", content: systemPrompt }, ...messages],
    });

    return completion.choices[0]?.message?.content?.trim() ?? "";
  },
};
