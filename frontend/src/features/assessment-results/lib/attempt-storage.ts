import type { AssessmentEvidence, AssessmentReport } from "../types";

export const RESULTS_ROUTE = "/assessments/results";

/**
 * The latest attempt (evidence + its report once graded), kept per tab in
 * sessionStorage so the results page survives a refresh without re-grading.
 * Replace with a stored attempt id once the backend persists attempts.
 */
const STORAGE_KEY = "orbit.assessment.attempt";

export type StoredAttempt = {
  id: string;
  evidence: AssessmentEvidence;
  report: AssessmentReport | null;
};

function write(attempt: StoredAttempt) {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(attempt));
  } catch {
    // Storage blocked: the results page shows "evidence unavailable".
  }
}

export function saveAttemptEvidence(evidence: AssessmentEvidence) {
  write({ id: crypto.randomUUID(), evidence, report: null });
}

export function saveAttemptReport(
  attempt: StoredAttempt,
  report: AssessmentReport,
) {
  write({ ...attempt, report });
}

/** Raw stored value. A string, so it is stable for useSyncExternalStore. */
export function readStoredAttempt(): string | null {
  try {
    return sessionStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

export function parseStoredAttempt(raw: string | null): StoredAttempt | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<StoredAttempt>;
    if (typeof value.id !== "string" || !value.evidence) return null;
    return {
      id: value.id,
      evidence: value.evidence,
      report: value.report ?? null,
    };
  } catch {
    return null;
  }
}
