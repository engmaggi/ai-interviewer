import type { AssessmentReport } from "@/features/assessment-results/types";

export interface OverviewStat {
  label: string;
  value: string;
  hint: string;
  tone: "brand" | "success" | "warning";
}

export interface SkillLevel {
  name: string;
  /** Assessed level, 1–4 (Basic → Advanced). */
  level: number;
}

export interface NextStep {
  title: string;
  description: string;
  tone: "brand" | "success" | "warning";
  /** Where the step leads (practice, assessment, …). */
  href: string;
}

export interface OverviewData {
  /** e.g. "Junior+ Frontend Developer"; null before the first graded assessment. */
  assessedLevel: string | null;
  /** Where the level comes from, or why there is none yet. */
  assessedNote: string;
  targetLevel: string;
  stats: OverviewStat[];
  skills: SkillLevel[];
  nextSteps: NextStep[];
}

/** `GET /api/assessment-sessions/stats` (backend `SessionStats`). */
export interface SessionStats {
  officialGraded: number;
  officialGradedThisMonth: number;
  practiceGraded: number;
}

/** What the dashboard is built from. */
export interface AssessmentOverview {
  /** `GET /api/assessments/latest`, or null before the first graded official session. */
  latest: AssessmentReport | null;
  stats: SessionStats;
}
