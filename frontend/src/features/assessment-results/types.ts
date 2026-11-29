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

/** `POST /api/assessments/evaluate` result. */
export type AssessmentReport = {
  attemptId: string;
  questionId: string;
  assessedLevel: AssessedLevel;
  overallScore: number;
  codeScore: number;
  /** null when the candidate gave no spoken answers. */
  interviewScore: number | null;
  competencies: CompetencyScore[];
  strengths: string[];
  gaps: string[];
  confidence: ConfidenceLevel;
  confidenceNote: string;
  summary: string;
};
