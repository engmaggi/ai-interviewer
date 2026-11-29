import "server-only";
import type { TargetSeniority } from "@/generated/prisma/client";
import { UnauthorizedError } from "@/lib/errors";
import { profilesRepository } from "@/modules/profiles/profiles.repository";

/**
 * The level interview (official) questions are picked for: the single place
 * that decides it.
 *
 * Today this is the target seniority chosen at registration. Once assessment
 * attempts are stored, return the candidate's latest assessed level here
 * instead (mapped to junior / mid / senior), so a candidate assessed below
 * their target gets questions for the level they actually showed.
 */
export async function resolveInterviewLevel(userId: string): Promise<TargetSeniority> {
  const profile = await profilesRepository.findOwn(userId);
  if (!profile) throw new UnauthorizedError("This account no longer exists.", "ACCOUNT_NOT_FOUND");
  return profile.targetSeniority;
}
