/** Answering a session's questions, one after another. */
export function sessionHref(sessionId: string) {
  return `/assessments/session/${encodeURIComponent(sessionId)}`;
}

/** The voice interview that follows a session's last answer. */
export function sessionInterviewHref(sessionId: string) {
  return `/assessments/voice-interview/${encodeURIComponent(sessionId)}`;
}
