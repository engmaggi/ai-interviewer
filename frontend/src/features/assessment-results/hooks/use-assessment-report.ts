"use client";

import { useQuery } from "@tanstack/react-query";

import { evaluateAttempt } from "../api";

/**
 * The attempt's report. The first visit grades it (a few seconds); after that
 * the backend returns the stored report, so a refresh never grades again.
 */
export function useAssessmentReport(attemptId: string) {
  const evaluation = useQuery({
    queryKey: ["assessment-report", attemptId],
    queryFn: () => evaluateAttempt(attemptId),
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
