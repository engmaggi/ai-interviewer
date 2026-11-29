import { z } from "zod";

/** Ladder shared with the frontend results page ("Junior+" sits between Junior and Mid). */
export const ASSESSED_LEVELS = ["junior", "junior_plus", "mid", "mid_plus", "senior"] as const;
export type AssessedLevel = (typeof ASSESSED_LEVELS)[number];

export const CONFIDENCE_LEVELS = ["low", "medium", "high"] as const;

/** The voice agent asks 3 follow-ups; a little room for repeats. */
export const MAX_INTERVIEW_TURNS = 6;

/** `POST /api/assessments/submit`. Everything else about the question is read from the bank. */
export const submitAttemptSchema = z.strictObject({
  questionId: z.string().trim().min(1).max(100),
  candidateCode: z.string().trim().min(1).max(20000),
});
export type SubmitAttemptInput = z.infer<typeof submitAttemptSchema>;

/** `POST /api/assessments/evaluate`: the attempt to grade (its evidence is read from the database). */
export const evaluateAttemptSchema = z.strictObject({
  attemptId: z.uuid(),
});

export const attemptIdParamSchema = z.object({ id: z.uuid() });

export const interviewAnswerSchema = z.strictObject({
  question: z.string().trim().min(1).max(2000),
  answer: z.string().trim().min(1).max(8000),
});
export type InterviewAnswer = z.infer<typeof interviewAnswerSchema>;

/** `POST /api/agent/attempts/{id}/transcript`: every answer so far (the agent resends all of them). */
export const transcriptSchema = z.strictObject({
  turns: z.array(interviewAnswerSchema).max(MAX_INTERVIEW_TURNS),
});

const rubricLevel = z.coerce.number().int().min(1).max(4);

/** What the grading model must return. Lenient on numbers (coerced), strict on shape. */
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
export type ModelReport = z.infer<typeof assessmentReportSchema>;

/** The report the results page shows (`POST /api/assessments/evaluate` response). */
export type AssessmentReport = ModelReport & {
  attemptId: string;
  questionId: string;
  codeScore: number;
};

/** `POST /api/assessments/submit` response. */
export type SubmittedAttempt = {
  attemptId: string;
  questionId: string;
  score: number;
  feedback: string;
  followUp: string;
};
