import { z } from "zod";
import { TOPIC_CODES } from "@/modules/questions/questions.constants";
import type { QuestionDto } from "@/modules/questions/questions.types";
import type { QuestionKind } from "./pick-questions";

/** Ladder shared with the frontend results page ("Junior+" sits between Junior and Mid). */
export const ASSESSED_LEVELS = ["junior", "junior_plus", "mid", "mid_plus", "senior"] as const;
export type AssessedLevel = (typeof ASSESSED_LEVELS)[number];

export const CONFIDENCE_LEVELS = ["low", "medium", "high"] as const;

/** Domains a session can run in: the official interview, or open practice. */
export const SESSION_DOMAINS = ["official", "practice"] as const;
export type SessionDomain = (typeof SESSION_DOMAINS)[number];

/** The voice agent asks 3 follow-ups; a little room for repeats. */
export const MAX_INTERVIEW_TURNS = 6;

/** `POST /api/assessment-sessions`. A topic only makes sense for practice. */
export const startSessionSchema = z
  .strictObject({
    domain: z.enum(SESSION_DOMAINS),
    topic: z.enum(TOPIC_CODES).optional(),
  })
  .refine((v) => v.domain === "practice" || !v.topic, {
    message: "A topic can only be chosen for practice.",
    path: ["topic"],
  });
export type StartSessionInput = z.infer<typeof startSessionSchema>;

/** `GET /api/assessment-sessions/current?domain=`. */
export const currentSessionQuerySchema = z.strictObject({
  domain: z.enum(SESSION_DOMAINS),
});

/** `POST /api/assessment-sessions/{id}/answers`: the current question's answer (locked once saved). */
export const answerSchema = z.strictObject({
  position: z.number().int().min(1).max(20),
  answer: z.string().trim().min(1).max(20000),
});
export type AnswerInput = z.infer<typeof answerSchema>;

export const sessionIdParamSchema = z.object({ id: z.uuid() });

export const interviewAnswerSchema = z.strictObject({
  question: z.string().trim().min(1).max(2000),
  answer: z.string().trim().min(1).max(8000),
});
export type InterviewAnswer = z.infer<typeof interviewAnswerSchema>;

/** `POST /api/agent/sessions/{id}/transcript`: every spoken answer so far. */
export const transcriptSchema = z.strictObject({
  turns: z.array(interviewAnswerSchema).max(MAX_INTERVIEW_TURNS),
});

const rubricLevel = z.coerce.number().int().min(1).max(4);
const score = z.coerce.number().min(0).max(100);

/** What the grading model must return. Lenient on numbers (coerced), strict on shape. */
export const assessmentReportSchema = z.object({
  assessedLevel: z.enum(ASSESSED_LEVELS),
  overallScore: score,
  answersScore: score,
  interviewScore: score.nullable(),
  questionScores: z
    .array(
      z.object({
        position: z.coerce.number().int().min(1),
        score,
        feedback: z.string().trim().max(400),
      }),
    )
    .max(20),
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

/** One question's grade, with what the results page needs to label it. */
export type QuestionScore = {
  position: number;
  title: string;
  kind: QuestionKind;
  score: number;
  feedback: string;
};

/** The report the results page shows. */
export type AssessmentReport = Omit<ModelReport, "questionScores"> & {
  sessionId: string;
  domain: SessionDomain;
  questionScores: QuestionScore[];
};

/** A session as the candidate sees it. Questions after the current one stay hidden. */
export type SessionView = {
  sessionId: string;
  domain: SessionDomain;
  focusTopic: string | null;
  status: "answering" | "interviewing" | "graded";
  totalQuestions: number;
  /** The question to answer now (1-based), or null once every question is answered. */
  currentPosition: number | null;
  questions: {
    position: number;
    kind: QuestionKind;
    /** null for questions not reached yet. */
    question: QuestionDto | null;
    answer: string | null;
  }[];
};

/** `GET /api/assessment-sessions/stats`: how many sessions the candidate has finished. */
export type SessionStats = {
  /** Graded official sessions, ever and this calendar month (UTC). */
  officialGraded: number;
  officialGradedThisMonth: number;
  practiceGraded: number;
};

/** `GET /api/assessment-sessions/practice-topics`. */
export type PracticeTopic = {
  code: string;
  label: string;
  coding: number;
  conceptual: number;
};
