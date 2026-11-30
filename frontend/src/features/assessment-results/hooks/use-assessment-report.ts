"use client";

import { useQuery } from "@tanstack/react-query";

import { evaluateSession } from "../api";

/**
 * The session's report. The first visit grades it (a few seconds); after that
 * the backend returns the stored report, so a refresh never grades again.
 */
export function useAssessmentReport(sessionId: string) {
  const evaluation = useQuery({
    queryKey: ["assessment-report", sessionId],
    queryFn: () => evaluateSession(sessionId),
    staleTime: Infinity,
    retry: false,
  });

  return {
    report: evaluation.data ?? null,
    isEvaluating: evaluation.isFetching,
    error: evaluation.error,
    retry: () => void evaluation.refetch(),
  };
}
