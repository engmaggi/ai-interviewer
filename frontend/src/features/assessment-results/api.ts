import { api } from "@/lib/api/client";

import type { AssessmentEvidence, AssessmentReport } from "./types";

/** Grades code + voice interview into a level report. Throws `ApiError` on failure. */
export function evaluateAssessment(evidence: AssessmentEvidence) {
  return api.post<AssessmentReport>("/api/assessments/evaluate", evidence);
}
