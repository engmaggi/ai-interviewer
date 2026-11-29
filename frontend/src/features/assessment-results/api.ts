import { api } from "@/lib/api/client";

import type { AssessmentReport } from "./types";

/**
 * Grades the attempt from what the backend stored (code review + the voice
 * agent's transcript). Idempotent: a graded attempt returns its stored report.
 * Throws `ApiError` on failure.
 */
export function evaluateAttempt(attemptId: string) {
  return api.post<AssessmentReport>("/api/assessments/evaluate", { attemptId });
}

/** The latest graded interview report (the skill profile). 404 `NO_ASSESSMENT` until one exists. */
export function fetchLatestReport() {
  return api.get<AssessmentReport>("/api/assessments/latest");
}
