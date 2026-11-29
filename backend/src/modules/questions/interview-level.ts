import "server-only";
import type { AssessedLevel, TargetSeniority } from "@/generated/prisma/client";
import { UnauthorizedError } from "@/lib/errors";
import { assessmentsRepository } from "@/modules/assessments/assessments.repository";
import { profilesRepository } from "@/modules/profiles/profiles.repository";

/** The assessed ladder has half steps; interview questions use the three main levels. */
const SENIORITY_FOR_LEVEL: Record<AssessedLevel, TargetSeniority> = {
  junior: "junior",
  junior_plus: "junior",
  mid: "mid",
  mid_plus: "mid",
  senior: "senior",
};

/**
 * The level interview (official) questions are picked for: the single place
 * that decides it.
 *
 * The candidate's latest graded interview attempt wins, so someone assessed
 * below their target gets questions for the level they actually showed (and
 * above it after a strong result). Before any graded interview, it's the
 * target seniority chosen at registration. Practice attempts don't count.
 */
export async function resolveInterviewLevel(userId: string): Promise<TargetSeniority> {
  const assessed = await assessmentsRepository.latestOfficialLevel(userId);
  if (assessed) return SENIORITY_FOR_LEVEL[assessed];

  const profile = await profilesRepository.findOwn(userId);
  if (!profile) throw new UnauthorizedError("This account no longer exists.", "ACCOUNT_NOT_FOUND");
  return profile.targetSeniority;
}
