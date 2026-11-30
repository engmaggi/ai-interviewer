import type { Metadata } from "next";

import { Alert } from "@/components/ui/alert";
import { requireUser } from "@/features/auth/server/session";
import { LevelSummaryCard } from "@/features/overview/components/level-summary-card";
import { NextStepsCard } from "@/features/overview/components/next-steps-card";
import { SkillProfileCard } from "@/features/overview/components/skill-profile-card";
import { StatCard } from "@/features/overview/components/stat-card";
import {
  buildOverview,
  latestResultsHref,
} from "@/features/overview/lib/build-overview";
import { getAssessmentOverview } from "@/features/overview/server/get-overview";
import { getFirstName } from "@/lib/format";

export const metadata: Metadata = { title: "Overview" };

const EMPTY_SUMMARY = {
  latest: null,
  stats: { officialGraded: 0, officialGradedThisMonth: 0, practiceGraded: 0 },
};

export default async function OverviewPage() {
  const [user, summary] = await Promise.all([
    requireUser(),
    getAssessmentOverview(),
  ]);
  const overview = buildOverview(summary ?? EMPTY_SUMMARY, {
    roleLabel: user.developerRole.label,
    target: user.targetSeniority,
  });

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-heading-lg">
          Welcome back, {getFirstName(user.displayName)} 👋
        </h1>
        <p className="text-body-sm text-muted-foreground">
          Your frontend career snapshot and next best steps.
        </p>
      </header>

      {summary ? null : (
        <Alert>
          Your assessment summary couldn&apos;t be loaded right now. Refresh the
          page to try again.
        </Alert>
      )}

      <LevelSummaryCard
        assessedLevel={overview.assessedLevel}
        note={overview.assessedNote}
        targetLevel={overview.targetLevel}
      />

      <section aria-label="Key metrics" className="grid gap-4 md:grid-cols-3">
        {overview.stats.map((stat) => (
          <StatCard key={stat.label} {...stat} />
        ))}
      </section>

      <div className="grid gap-4 md:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]">
        <SkillProfileCard
          skills={overview.skills}
          reportHref={summary ? latestResultsHref(summary) : null}
        />
        <NextStepsCard steps={overview.nextSteps} />
      </div>
    </div>
  );
}
