"use client";

import { useMemo, useSyncExternalStore } from "react";
import { useQuery } from "@tanstack/react-query";

import { evaluateAssessment } from "../api";
import {
  parseStoredAttempt,
  readStoredAttempt,
  saveAttemptReport,
} from "../lib/attempt-storage";

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
}

/**
 * The latest attempt's report. Grades the attempt once (then reads it from
 * storage), so refreshing the results page does not call the AI again.
 */
export function useAssessmentReport() {
  const raw = useSyncExternalStore(
    subscribe,
    readStoredAttempt,
    () => undefined,
  );
  const attempt = useMemo(
    () => (raw === undefined ? null : parseStoredAttempt(raw)),
    [raw],
  );

  const evaluation = useQuery({
    queryKey: ["assessment-report", attempt?.id],
    queryFn: async () => {
      const report = await evaluateAssessment(attempt!.evidence);
      saveAttemptReport(attempt!, report);
      return report;
    },
    enabled: Boolean(attempt && !attempt.report),
    staleTime: Infinity,
    retry: false,
  });

  return {
    /** False until sessionStorage has been read (server render / hydration). */
    ready: raw !== undefined,
    attempt,
    report: attempt?.report ?? evaluation.data ?? null,
    isEvaluating: evaluation.isFetching,
    error: evaluation.error,
    retry: () => void evaluation.refetch(),
  };
}
