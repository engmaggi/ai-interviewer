import { api } from "@/lib/api/client";

import type { AssessmentReport } from "./types";

/**
 * Grades the session from what the backend stored (the answers + the voice
 * agent's transcript). Idempotent: a graded session returns its stored report.
 * Throws `ApiError` on failure.
 */
export function evaluateSession(sessionId: string) {
  return api.post<AssessmentReport>(
    `/api/assessment-sessions/${encodeURIComponent(sessionId)}/evaluate`,
  );
}

/** The latest graded interview report (the skill profile). 404 `NO_ASSESSMENT` until one exists. */
export function fetchLatestReport() {
  return api.get<AssessmentReport>("/api/assessments/latest");
}
