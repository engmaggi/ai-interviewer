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

export type InterviewResponseInput = z.infer<
  typeof interviewResponseSchema
>;
export const codingAssessmentSchema = z.strictObject({
  questionId: z.string().trim().min(1).max(100),
  title: z.string().trim().min(1).max(200),
  prompt: z.string().trim().min(1).max(4000),
  candidateCode: z.string().trim().min(1).max(20000),
});

export type CodingAssessmentInput = z.infer<
  typeof codingAssessmentSchema
>;
export const followUpAssessmentSchema = z.strictObject({
  questionId: z.string().trim().min(1).max(100),
  followUpQuestion: z.string().trim().min(1).max(2000),
  candidateAnswer: z.string().trim().min(1).max(8000),
});

export type FollowUpAssessmentInput = z.infer<
  typeof followUpAssessmentSchema
>;
