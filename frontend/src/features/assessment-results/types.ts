/** Mirrors `ASSESSED_LEVELS` in backend/src/modules/assessments/assessments.schemas.ts. */
export const ASSESSED_LEVELS = [
  "junior",
  "junior_plus",
  "mid",
  "mid_plus",
  "senior",
] as const;
export type AssessedLevel = (typeof ASSESSED_LEVELS)[number];

export type ConfidenceLevel = "low" | "medium" | "high";

export type CompetencyScore = {
  name: string;
  /** 4-level rubric: 1 Basic · 2 Developing · 3 Proficient · 4 Advanced. */
  level: number;
};

/** One question's grade on the results page. */
export type QuestionScore = {
  position: number;
  title: string;
  kind: "coding" | "conceptual";
  /** 0–100. */
  score: number;
  feedback: string;
};

/** A graded session (`POST /api/assessment-sessions/{id}/evaluate`). */
export type AssessmentReport = {
  sessionId: string;
  domain: "official" | "practice";
  assessedLevel: AssessedLevel;
  overallScore: number;
  /** Average of the written answers (code and text). */
  answersScore: number;
  /** null when the candidate gave no spoken answers. */
  interviewScore: number | null;
  questionScores: QuestionScore[];
  competencies: CompetencyScore[];
  strengths: string[];
  gaps: string[];
  confidence: ConfidenceLevel;
  confidenceNote: string;
  summary: string;
};
