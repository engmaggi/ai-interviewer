import { Card } from "@/components/ui/card";
import type { TargetSeniority } from "@/lib/constants/user";

import {
  ASSESSED_LEVEL_LABELS,
  describeGapToTarget,
  getTargetLabel,
} from "../lib/levels";
import type { AssessmentReport } from "../types";

type AssessedLevelCardProps = {
  report: AssessmentReport;
  target: TargetSeniority;
};

function ScoreStat({ label, value }: { label: string; value: number | null }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-label-sm text-muted-foreground uppercase">{label}</dt>
      <dd className="text-heading-sm text-foreground tabular-nums">
        {value === null ? (
          <span className="text-muted-foreground" title="No spoken answers">
            —
          </span>
        ) : (
          <>
            {Math.round(value)}
            <span className="text-body-sm text-muted-foreground">/100</span>
          </>
        )}
      </dd>
    </div>
  );
}

/**
 * Result hero (Figma "Result hero"): assessed level vs target, plus the scores
 * behind it. Mobile stacks · tablet two columns · desktop adds the gap pill on the right.
 */
export function AssessedLevelCard({ report, target }: AssessedLevelCardProps) {
  return (
    <Card padding="none" className="gap-0 p-4 sm:p-6 lg:px-7">
      <div className="grid gap-4 sm:grid-cols-2 sm:gap-6 lg:grid-cols-[1fr_1fr_auto] lg:items-center">
        <div>
          <p className="text-label-sm text-muted-foreground uppercase">
            Assessed level
          </p>
          <p className="mt-2 text-heading-lg text-foreground sm:text-display-lg">
            {ASSESSED_LEVEL_LABELS[report.assessedLevel]}
          </p>
        </div>

        <div>
          <p className="text-label-sm text-muted-foreground uppercase">
            Your target
          </p>
          <p className="mt-2 text-heading-md text-primary sm:text-heading-lg sm:text-foreground">
            {getTargetLabel(target)}
          </p>
        </div>

        <p className="w-fit rounded-full bg-primary-soft px-4 py-2 text-body-sm font-medium text-primary sm:col-span-2 lg:col-span-1">
          {describeGapToTarget(report.assessedLevel, target)}
        </p>
      </div>

      <dl className="mt-5 grid grid-cols-3 gap-3 border-t border-border pt-4 sm:max-w-md">
        <ScoreStat label="Overall" value={report.overallScore} />
        <ScoreStat label="Answers" value={report.answersScore} />
        <ScoreStat label="Interview" value={report.interviewScore} />
      </dl>
    </Card>
  );
}
