import { z } from "zod";
import { MAX_FOLLOW_UPS } from "./ai.constants";

export const interviewTurnSchema = z.strictObject({
  role: z.enum(["candidate", "interviewer"]),
  text: z.string().trim().min(1).max(12000),
});

export const interviewResponseSchema = z.strictObject({
  questionId: z.string().trim().min(1).max(100),
  candidateResponse: z.string().trim().min(1).max(12000),
  /**
   * Earlier turns for this question, oldest first, not including
   * `candidateResponse`. Empty on the first answer.
   */
  history: z
    .array(interviewTurnSchema)
    .max(MAX_FOLLOW_UPS * 2)
    .default([]),
});

export type InterviewTurn = z.infer<typeof interviewTurnSchema>;
export type InterviewResponseInput = z.infer<typeof interviewResponseSchema>;
