"use client";

import type { TargetSeniority } from "@/lib/constants/user";

import { useLatestReport } from "../hooks/use-latest-report";
import { ResultsView } from "./results-view";

/** Skill profile: the report of the candidate's latest graded interview. */
export function SkillProfileScreen({ target }: { target: TargetSeniority }) {
  const { report, isLoading, error, retry } = useLatestReport();

  return (
    <ResultsView
      title="Skill profile"
      description="Your level and competencies from your latest interview assessment, with the evidence behind them."
      target={target}
      report={report}
      isLoading={isLoading}
      loadingCopy={{
        title: "Loading your skill profile…",
        description: "Fetching the results of your latest assessment.",
      }}
      notFoundCopy={{
        title: "No skill profile yet",
        description:
          "Your skill profile comes from your interview assessments. Complete a coding challenge and its AI interview to see your level and competencies here.",
      }}
      error={error}
      retry={retry}
    />
  );
}
