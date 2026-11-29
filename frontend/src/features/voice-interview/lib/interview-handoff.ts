import { z } from "zod";

import type { VoiceInterviewContext } from "../types";

/** Page the candidate lands on after submitting a coding solution. */
export const VOICE_INTERVIEW_ROUTE = "/assessments/voice-interview";

/**
 * Hands the submitted solution from the IDE page to the voice interview page.
 * sessionStorage keeps it per tab and survives a refresh, without putting the
 * code in the URL. Swap for a backend submission id once submissions are stored.
 */
const STORAGE_KEY = "orbit.voice-interview.context";

const contextSchema = z.object({
  questionId: z.string().min(1),
  questionTitle: z.string().min(1),
  questionPrompt: z.string(),
  solution: z.string().optional(),
  firstQuestion: z.string().optional(),
  competency: z.string().optional(),
  codeReview: z.object({ score: z.number(), feedback: z.string() }).optional(),
});

export function saveInterviewContext(context: VoiceInterviewContext) {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(context));
  } catch {
    // Storage blocked (private mode, quota): the interview page shows its empty state.
  }
}

/** Raw stored value. A string, so it is stable for useSyncExternalStore. */
export function readStoredInterviewContext(): string | null {
  try {
    return sessionStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

export function parseInterviewContext(
  raw: string | null,
): VoiceInterviewContext | null {
  if (!raw) return null;
  try {
    const result = contextSchema.safeParse(JSON.parse(raw));
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

export function clearInterviewContext() {
  try {
    sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // Nothing to clear.
  }
}
