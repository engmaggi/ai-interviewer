import { queryOptions } from "@tanstack/react-query";

import { api } from "@/lib/api/client";

import type { AssessmentSession, PracticeTopic, SessionDomain } from "./types";

const BASE = "/api/assessment-sessions";

export const sessionKeys = {
  session: (sessionId: string) => ["assessment-session", sessionId] as const,
  current: (domain: SessionDomain) =>
    ["assessment-session", "current", domain] as const,
};

/** Starts a session: the backend picks 2 coding + 2 conceptual questions. */
export function startSession(domain: SessionDomain, topic?: string) {
  return api.post<AssessmentSession>(
    BASE,
    topic ? { domain, topic } : { domain },
  );
}

export function sessionQueryOptions(sessionId: string) {
  return queryOptions({
    queryKey: sessionKeys.session(sessionId),
    queryFn: () =>
      api.get<AssessmentSession>(`${BASE}/${encodeURIComponent(sessionId)}`),
    staleTime: 0,
    retry: false,
  });
}

/** The unfinished session of a domain, to resume it (404 `NO_SESSION` when none). */
export function currentSessionQueryOptions(domain: SessionDomain) {
  return queryOptions({
    queryKey: sessionKeys.current(domain),
    queryFn: () =>
      api.get<AssessmentSession>(
        `${BASE}/current?${new URLSearchParams({ domain })}`,
      ),
    staleTime: 0,
    retry: false,
  });
}

/** Locks the current question's answer; returns the session with the next question visible. */
export function submitAnswer(
  sessionId: string,
  position: number,
  answer: string,
) {
  return api.post<AssessmentSession>(
    `${BASE}/${encodeURIComponent(sessionId)}/answers`,
    { position, answer },
  );
}

export const practiceTopicsQueryOptions = queryOptions({
  queryKey: ["assessment-session", "practice-topics"],
  queryFn: () => api.get<PracticeTopic[]>(`${BASE}/practice-topics`),
  staleTime: 5 * 60 * 1000,
});
