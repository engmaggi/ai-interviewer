import type { TargetSeniority } from "@/lib/constants/user";

import {
  ASSESSED_LEVELS,
  type AssessedLevel,
  type ConfidenceLevel,
} from "../types";

export const ASSESSED_LEVEL_LABELS: Record<AssessedLevel, string> = {
  junior: "Junior",
  junior_plus: "Junior+",
  mid: "Mid-level",
  mid_plus: "Mid+",
  senior: "Senior",
};

/** Where each self-reported target sits on the assessed ladder. */
const TARGET_ON_LADDER: Record<TargetSeniority, AssessedLevel> = {
  junior: "junior",
  mid: "mid",
  senior: "senior",
};

export const MAX_RUBRIC_LEVEL = 4;

const RUBRIC_LABELS = ["Basic", "Developing", "Proficient", "Advanced"];

/** Proficient (3) and above read as a strength. */
export const STRENGTH_RUBRIC_LEVEL = 3;

export function getRubricLabel(level: number) {
  return RUBRIC_LABELS[Math.min(Math.max(level, 1), MAX_RUBRIC_LEVEL) - 1];
}

export function getTargetLabel(target: TargetSeniority) {
  return ASSESSED_LEVEL_LABELS[TARGET_ON_LADDER[target]];
}

const COUNT_WORDS = ["One", "Two", "Three", "Four"];

/** "One level below your target", "At your target level", … */
export function describeGapToTarget(
  assessed: AssessedLevel,
  target: TargetSeniority,
) {
  const steps =
    ASSESSED_LEVELS.indexOf(assessed) -
    ASSESSED_LEVELS.indexOf(TARGET_ON_LADDER[target]);
  if (steps === 0) return "At your target level";

  const count = Math.abs(steps);
  const amount = `${COUNT_WORDS[count - 1] ?? count} level${count > 1 ? "s" : ""}`;
  return `${amount} ${steps < 0 ? "below" : "above"} your target`;
}

export const CONFIDENCE_LABELS: Record<ConfidenceLevel, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
};
