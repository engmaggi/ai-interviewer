import "server-only";

import type { AssessmentReport } from "@/features/assessment-results/types";
import { ApiError } from "@/lib/api/client";
import { serverApi } from "@/lib/api/server";

import type { AssessmentOverview, SessionStats } from "../types";

/** The latest graded official report, or null before the first one (404). */
async function getLatestReport(): Promise<AssessmentReport | null> {
  try {
    return await serverApi.get<AssessmentReport>("/api/assessments/latest");
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) return null;
    throw err;
  }
}

/**
 * The dashboard's data for the signed-in user: the latest result (level,
 * competencies, gaps) and how many sessions were finished. Null if the backend
 * can't be reached.
 */
export async function getAssessmentOverview(): Promise<AssessmentOverview | null> {
  try {
    const [latest, stats] = await Promise.all([
      getLatestReport(),
      serverApi.get<SessionStats>("/api/assessment-sessions/stats"),
    ]);
    return { latest, stats };
  } catch {
    return null;
  }
}
