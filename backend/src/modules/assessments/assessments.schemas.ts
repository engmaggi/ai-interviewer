import { z } from "zod";

/** Ladder shared with the frontend results page ("Junior+" sits between Junior and Mid). */
export const ASSESSED_LEVELS = ["junior", "junior_plus", "mid", "mid_plus", "senior"] as const;
export type AssessedLevel = (typeof ASSESSED_LEVELS)[number];

export const CONFIDENCE_LEVELS = ["low", "medium", "high"] as const;

/** Max spoken follow-ups we accept; the voice agent asks 3. */
const MAX_INTERVIEW_TURNS = 6;

export const interviewAnswerSchema = z.strictObject({
  question: z.string().trim().min(1).max(2000),
  answer: z.string().trim().min(1).max(8000),
});

/** `POST /api/assessments/evaluate`: all evidence from one coding assessment attempt. */
export const assessmentEvaluationSchema = z.strictObject({
  questionId: z.string().trim().min(1).max(100),
  title: z.string().trim().min(1).max(200),
  prompt: z.string().trim().min(1).max(4000),
  /** Competency the question measures, e.g. "React". */
  competency: z.string().trim().min(1).max(100),
  candidateCode: z.string().trim().min(1).max(20000),
  codeReview: z.strictObject({
    score: z.number().min(0).max(100),
    feedback: z.string().trim().max(4000),
  }),
  /** Spoken answers from the voice interview. Empty when it was skipped or ended early. */
  interview: z.array(interviewAnswerSchema).max(MAX_INTERVIEW_TURNS).default([]),
});

export type AssessmentEvaluationInput = z.infer<typeof assessmentEvaluationSchema>;

const rubricLevel = z.coerce.number().int().min(1).max(4);

/** What the model must return. Lenient on numbers (coerced), strict on shape. */
export const assessmentReportSchema = z.object({
  assessedLevel: z.enum(ASSESSED_LEVELS),
  overallScore: z.coerce.number().min(0).max(100),
  interviewScore: z.coerce.number().min(0).max(100).nullable(),
  competencies: z
    .array(z.object({ name: z.string().trim().min(1).max(60), level: rubricLevel }))
    .min(1)
    .max(8),
  strengths: z.array(z.string().trim().min(1).max(160)).max(4),
  gaps: z.array(z.string().trim().min(1).max(160)).max(4),
  confidence: z.enum(CONFIDENCE_LEVELS),
  confidenceNote: z.string().trim().max(300),
  summary: z.string().trim().max(600),
});

export type AssessmentReport = z.infer<typeof assessmentReportSchema> & {
  questionId: string;
  codeScore: number;
};
