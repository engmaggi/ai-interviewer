import type { QuestionDifficulty, TargetSeniority } from "@/generated/prisma/client";

/** Mock interviews only use the official question set. */
export const INTERVIEW_DOMAIN = "official";

/** How many follow-up questions the AI interviewer asks after the first answer. */
export const FOLLOW_UP_COUNT = 3;

/** The candidate's target seniority decides the difficulty. Mirrored in frontend/src/features/interview/constants.ts. */
export const DIFFICULTY_BY_SENIORITY = {
  junior: "easy",
  mid: "medium",
  senior: "hard",
} as const satisfies Record<TargetSeniority, QuestionDifficulty>;

/** Limits per user and hour. Scoring has its own budget, so running out of questions never blocks a score. */
export const FOLLOW_UPS_PER_HOUR = 25;
export const SCORES_PER_HOUR = 25;

/** How much the follow-up replies count towards the final score; the question's rubric is the rest. */
export const REASONING_WEIGHT = 0.3;
