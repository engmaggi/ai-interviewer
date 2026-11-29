import { z } from "zod";

export const interviewResponseSchema = z.strictObject({
  questionId: z.string().trim().min(1).max(100),
  candidateResponse: z.string().trim().min(1).max(12000),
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