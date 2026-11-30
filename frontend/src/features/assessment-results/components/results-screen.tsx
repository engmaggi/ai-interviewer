"use client";

import type { TargetSeniority } from "@/lib/constants/user";

import { useAssessmentReport } from "../hooks/use-assessment-report";
import { ResultsView } from "./results-view";

/** One session's results (`/assessments/results/[sessionId]`); grades it on first visit. */
export function ResultsScreen({
  sessionId,
  target,
}: {
  sessionId: string;
  target: TargetSeniority;
}) {
  const { report, isEvaluating, error, retry } = useAssessmentReport(sessionId);

  return (
    <ResultsView
      title={
        report?.domain === "practice"
          ? "Practice results"
          : "Your assessment results"
      }
      description={
        report?.domain === "practice"
          ? "How your practice session went. Practice doesn't change your assessed level."
          : "A transparent view of your demonstrated skills, with evidence behind every level."
      }
      target={target}
      report={report}
      isLoading={isEvaluating}
      loadingCopy={{
        title: "Evaluating your evidence…",
        description:
          "Orbit is reviewing your code and your interview answers. This takes a few seconds.",
      }}
      notFoundCopy={{
        // Missing, or someone else's session (RLS hides it).
        title: "Evidence unavailable",
        description:
          "This session doesn't exist or isn't yours. Complete a coding challenge and its AI interview to see your results.",
      }}
      error={error}
      retry={retry}
    />
  );
}
