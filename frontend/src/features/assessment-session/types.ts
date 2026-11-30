import type { CodingQuestion } from "@/features/code-ide/types";

/** `official` = the interview assessment (sets the level) · `practice` = open practice. */
export type SessionDomain = "official" | "practice";

/** Coding challenges are answered in the IDE; conceptual questions as text. */
export type QuestionKind = "coding" | "conceptual";

/** One question of a session. `question` is null until the candidate reaches it. */
export type SessionQuestion = {
  position: number;
  kind: QuestionKind;
  question: CodingQuestion | null;
  answer: string | null;
};

/** Mirrors `SessionView` in backend/src/modules/assessments/assessments.schemas.ts. */
export type AssessmentSession = {
  sessionId: string;
  domain: SessionDomain;
  focusTopic: string | null;
  status: "answering" | "interviewing" | "graded";
  totalQuestions: number;
  /** The question to answer now (1-based), or null once all are answered. */
  currentPosition: number | null;
  questions: SessionQuestion[];
};

/** `GET /api/assessment-sessions/practice-topics` item. */
export type PracticeTopic = {
  code: string;
  label: string;
  coding: number;
  conceptual: number;
};
