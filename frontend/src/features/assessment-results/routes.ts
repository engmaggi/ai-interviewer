/** Results page of one attempt (the backend grades it on first visit). */
export function resultsHref(attemptId: string) {
  return `/assessments/results/${encodeURIComponent(attemptId)}`;
}
