"use client";

import type { TargetSeniority } from "@/lib/constants/user";

import { useAssessmentReport } from "../hooks/use-assessment-report";
import { ResultsView } from "./results-view";

/** One attempt's results (`/assessments/results/[attemptId]`); grades it on first visit. */
export function ResultsScreen({
  attemptId,
  target,
}: {
  attemptId: string;
  target: TargetSeniority;
}) {
  const { report, isEvaluating, error, retry } = useAssessmentReport(attemptId);

  return (
    <ResultsView
      title="Your assessment results"
      description="A transparent view of your demonstrated skills, with evidence behind every level."
      target={target}
      report={report}
      isLoading={isEvaluating}
      loadingCopy={{
        title: "Evaluating your evidence…",
        description:
          "Orbit is reviewing your code and your interview answers. This takes a few seconds.",
      }}
      notFoundCopy={{
        // Missing, or someone else's attempt (RLS hides it).
        title: "Evidence unavailable",
        description:
          "This assessment doesn't exist or isn't yours. Complete a coding challenge and its AI interview to see your results.",
      }}
      error={error}
      retry={retry}
    />
  );
}
