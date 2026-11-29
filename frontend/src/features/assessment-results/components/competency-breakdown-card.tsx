import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

import {
  getRubricLabel,
  MAX_RUBRIC_LEVEL,
  STRENGTH_RUBRIC_LEVEL,
} from "../lib/levels";
import type { CompetencyScore } from "../types";

/** Figma "Competency breakdown": one rubric bar per competency. */
export function CompetencyBreakdownCard({
  competencies,
  className,
}: {
  competencies: CompetencyScore[];
  className?: string;
}) {
  return (
    <Card padding="none" className={cn("gap-5 p-4 sm:gap-6 sm:p-6", className)}>
      <CardHeader>
        <CardTitle className="text-heading-md">Competency breakdown</CardTitle>
        <CardDescription className="text-body-sm">
          Scores use a 4-level rubric and are backed by assessment evidence.
        </CardDescription>
      </CardHeader>

      <ul className="flex flex-col gap-5 sm:gap-6">
        {competencies.map((competency) => {
          const isStrength = competency.level >= STRENGTH_RUBRIC_LEVEL;
          return (
            <li
              key={competency.name}
              className="grid grid-cols-[minmax(0,7.5rem)_minmax(0,1fr)_5rem] items-center gap-3 sm:grid-cols-[minmax(0,11rem)_minmax(0,1fr)_6rem] sm:gap-5"
            >
              <span className="text-body-sm text-foreground">
                {competency.name}
              </span>
              <Progress
                value={competency.level}
                max={MAX_RUBRIC_LEVEL}
                label={`${competency.name}: ${getRubricLabel(competency.level)}`}
                tone={isStrength ? "success" : "brand"}
              />
              <span
                className={cn(
                  "text-body-sm",
                  isStrength ? "text-success" : "text-muted-foreground",
                )}
              >
                {getRubricLabel(competency.level)}
              </span>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
