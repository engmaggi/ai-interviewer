import {
  ASSESSED_LEVEL_LABELS,
  getRubricLabel,
  getTargetLabel,
  STRENGTH_RUBRIC_LEVEL,
} from "@/features/assessment-results/lib/levels";
import { resultsHref } from "@/features/assessment-results/routes";
import type { TargetSeniority } from "@/lib/constants/user";

import type { AssessmentOverview, NextStep, OverviewData } from "../types";

const ASSESSMENTS_ROUTE = "/assessments";
const PRACTICE_ROUTE = "/practice";

const pad = (n: number) => String(n).padStart(2, "0");

type Profile = { roleLabel: string; target: TargetSeniority };

/** What to do next: the latest result's gaps first, then measure progress again. */
function buildNextSteps(overview: AssessmentOverview): NextStep[] {
  const latest = overview.latest;
  if (!latest) {
    return [
      {
        title: "Take your first assessment",
        description: "2 coding + 2 conceptual questions and a voice interview",
        tone: "brand",
        href: ASSESSMENTS_ROUTE,
      },
      {
        title: "Warm up with practice",
        description: "Pick a topic; practice never changes your level",
        tone: "success",
        href: PRACTICE_ROUTE,
      },
    ];
  }

  const weakest = [...latest.competencies]
    .filter((c) => c.level < STRENGTH_RUBRIC_LEVEL)
    .sort((a, b) => a.level - b.level);
  const gapSteps: NextStep[] = (
    latest.gaps.length ? latest.gaps : weakest.map((c) => c.name)
  )
    .slice(0, 2)
    .map((gap, i) => ({
      title: latest.gaps.length ? gap : `Strengthen ${gap}`,
      description:
        i === 0
          ? "Your biggest gap from the latest assessment"
          : "Practise this next",
      tone: i === 0 ? "brand" : "success",
      href: PRACTICE_ROUTE,
    }));

  return [
    ...gapSteps,
    {
      title: "Retake the assessment",
      description: "Measure your progress",
      tone: "warning",
      href: ASSESSMENTS_ROUTE,
    },
  ];
}

/**
 * Turns the backend summary and the profile into the dashboard's view model.
 * Pure (no I/O), so it can be tested on its own.
 */
export function buildOverview(
  overview: AssessmentOverview,
  profile: Profile,
): OverviewData {
  const latest = overview.latest;
  const { officialGraded, officialGradedThisMonth, practiceGraded } =
    overview.stats;
  const strong =
    latest?.competencies.filter((c) => c.level >= STRENGTH_RUBRIC_LEVEL) ?? [];
  const weak =
    latest?.competencies.filter((c) => c.level < STRENGTH_RUBRIC_LEVEL) ?? [];

  return {
    assessedLevel: latest
      ? `${ASSESSED_LEVEL_LABELS[latest.assessedLevel]} ${profile.roleLabel}`
      : null,
    assessedNote: latest
      ? "Based on your latest official assessment"
      : "You haven't completed an official assessment yet",
    targetLevel: getTargetLabel(profile.target),
    stats: [
      {
        label: "Assessments",
        value: pad(officialGraded),
        hint:
          officialGradedThisMonth > 0
            ? `+${officialGradedThisMonth} this month`
            : practiceGraded > 0
              ? `${practiceGraded} practice session${practiceGraded === 1 ? "" : "s"}`
              : "None completed yet",
        tone: "brand",
      },
      {
        label: "Skills at level 3+",
        value: latest ? pad(strong.length) : "—",
        hint: latest
          ? `of ${latest.competencies.length} assessed competencies`
          : "Shown after your first assessment",
        tone: "success",
      },
      {
        label: "Priority gaps",
        value: latest ? pad(weak.length) : "—",
        hint: latest
          ? weak.length
            ? `Lowest: ${[...weak].sort((a, b) => a.level - b.level)[0]?.name} (${getRubricLabel([...weak].sort((a, b) => a.level - b.level)[0]?.level ?? 1)})`
            : "No competency below Proficient"
          : "Shown after your first assessment",
        tone: "warning",
      },
    ],
    skills: latest?.competencies ?? [],
    nextSteps: buildNextSteps(overview),
  };
}

/** Link to the full report behind the dashboard, when there is one. */
export function latestResultsHref(overview: AssessmentOverview): string | null {
  return overview.latest ? resultsHref(overview.latest.sessionId) : null;
}
