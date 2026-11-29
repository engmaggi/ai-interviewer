import type { TargetSeniority } from "@/lib/constants/user";

import type { QuestionType } from "./types";

// Mirrors backend/src/modules/interviews/*.ts, which enforces these rules.
export const INTERVIEW_DOMAIN = "official";
export const MAX_CODE_LENGTH = 12_000;
export const MAX_ANSWER_LENGTH = 4_000;

export const DIFFICULTY_BY_SENIORITY = {
  junior: "easy",
  mid: "medium",
  senior: "hard",
} as const satisfies Record<TargetSeniority, string>;

export type InterviewDifficulty =
  (typeof DIFFICULTY_BY_SENIORITY)[TargetSeniority];

export const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  coding_challenge: "Coding challenge",
  technical_knowledge: "Technical knowledge",
  system_design: "System design",
  behavioural: "Behavioural",
};
