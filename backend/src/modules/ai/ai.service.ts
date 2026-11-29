import "server-only";
import Groq from "groq-sdk";
import type { ZodType } from "zod";
import { groqApiKey } from "@/lib/env";
import { RateLimitError, UpstreamError } from "@/lib/errors";
import { AI_CONFIG } from "./ai.constants";

// Created on first use: the Groq constructor throws without a key, which would break `next build`.
let client: Groq | undefined;
function getClient() {
  client ??= new Groq({
    apiKey: groqApiKey(),
    timeout: AI_CONFIG.timeoutMs,
    maxRetries: AI_CONFIG.maxRetries,
  });
  return client;
}

type ResponseFormat = Parameters<Groq["chat"]["completions"]["create"]>[0]["response_format"];

async function complete(
  systemPrompt: string,
  userMessage: string,
  temperature: number,
  responseFormat?: ResponseFormat,
): Promise<string> {
  const groq = getClient();

  let reply: string | undefined;
  try {
    const completion = await groq.chat.completions.create({
      model: AI_CONFIG.model,
      temperature,
      max_completion_tokens: AI_CONFIG.maxCompletionTokens,
      reasoning_effort: AI_CONFIG.reasoningEffort,
      ...(responseFormat ? { response_format: responseFormat } : {}),
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userMessage },
      ],
    });
    reply = completion.choices[0]?.message?.content?.trim();
  } catch (err) {
    // Log no bodies or messages: a failed-generation error can quote the candidate or the model.
    const status = err instanceof Groq.APIError ? err.status : undefined;
    console.error("[groq]", status ?? "", err instanceof Error ? err.name : "unknown error");
    if (status === 429) {
      throw new RateLimitError("The interviewer is busy right now. Please try again in a minute.");
    }
    throw new UpstreamError("The interviewer is unavailable right now. Please try again.");
  }

  if (!reply) throw new UpstreamError("The interviewer did not reply. Please try again.");
  return reply;
}

export const aiService = {
  generateReply(systemPrompt: string, userMessage: string): Promise<string> {
    return complete(systemPrompt, userMessage, AI_CONFIG.temperature);
  },

  /** A reply constrained to a JSON schema. Validated again with Zod: model output is never trusted. */
  async generateJson<T>(
    systemPrompt: string,
    userMessage: string,
    format: { name: string; jsonSchema: Record<string, unknown>; schema: ZodType<T> },
  ): Promise<T> {
    const reply = await complete(systemPrompt, userMessage, 0, {
      type: "json_schema",
      json_schema: { name: format.name, strict: true, schema: format.jsonSchema },
    });

    let parsed: unknown;
    try {
      parsed = JSON.parse(reply);
    } catch {
      parsed = undefined;
    }
    const result = format.schema.safeParse(parsed);
    if (!result.success) throw new UpstreamError("The interviewer's reply could not be read. Please try again.");
    return result.data;
  },
};
