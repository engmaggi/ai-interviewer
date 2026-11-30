/** Results page of one session (the backend grades it on first visit). */
export function resultsHref(sessionId: string) {
  return `/assessments/results/${encodeURIComponent(sessionId)}`;
}
