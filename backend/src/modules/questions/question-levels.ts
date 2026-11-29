import type { ProficiencyLevel, TargetSeniority } from "@/generated/prisma/client";

/** Question levels, lowest first. `all_levels` (and no level) fits every candidate. */
const PROFICIENCY_LADDER = ["basic", "developing", "proficient", "advanced"] as const;
type LadderLevel = (typeof PROFICIENCY_LADDER)[number];

/**
 * Lowest question level each candidate level gets in the interview (that level
 * and above): junior → every level, mid → developing+, senior → proficient+.
 */
const INTERVIEW_FLOOR: Record<TargetSeniority, LadderLevel> = {
  junior: "basic",
  mid: "developing",
  senior: "proficient",
};

type LevelledQuestion = {
  questionType: string;
  targetProficiency: ProficiencyLevel | null;
};

/** Position on the ladder, or null for questions that fit every level. */
function rank(level: ProficiencyLevel | null): number | null {
  if (!level || level === "all_levels") return null;
  return PROFICIENCY_LADDER.indexOf(level);
}

/**
 * Keeps the interview questions for a candidate's level and above.
 *
 * Applied per question type, so each type (coding, technical, …) is judged on
 * its own. When a type has nothing at the candidate's level or above, it falls
 * back to the nearest level below that has questions, so a candidate is never
 * left without questions (e.g. a senior while the bank has no advanced coding
 * challenges yet). Input order is preserved.
 */
export function filterForInterviewLevel<T extends LevelledQuestion>(
  questions: T[],
  level: TargetSeniority,
): T[] {
  const floor = PROFICIENCY_LADDER.indexOf(INTERVIEW_FLOOR[level]);

  const byType = new Map<string, T[]>();
  for (const question of questions) {
    const group = byType.get(question.questionType) ?? [];
    group.push(question);
    byType.set(question.questionType, group);
  }

  const keep = new Set<T>();
  for (const group of byType.values()) {
    const atOrAbove = group.filter((question) => {
      const position = rank(question.targetProficiency);
      return position === null || position >= floor;
    });

    if (atOrAbove.length > 0) {
      atOrAbove.forEach((question) => keep.add(question));
      continue;
    }

    // Nothing at this level or above: use the nearest level below.
    const nearestBelow = Math.max(
      ...group.map((question) => rank(question.targetProficiency) ?? -1),
    );
    group
      .filter((question) => rank(question.targetProficiency) === nearestBelow)
      .forEach((question) => keep.add(question));
  }

  return questions.filter((question) => keep.has(question));
}
