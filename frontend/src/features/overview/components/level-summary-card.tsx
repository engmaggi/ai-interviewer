import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

type LevelSummaryCardProps = {
  /** null before the first graded official assessment. */
  assessedLevel: string | null;
  note: string;
  targetLevel: string;
};

export function LevelSummaryCard({
  assessedLevel,
  note,
  targetLevel,
}: LevelSummaryCardProps) {
  return (
    <Card padding="lg" className="gap-1.5">
      <p className="text-label-sm text-muted-foreground uppercase">
        Your assessed level
      </p>
      <h2 className="text-heading-lg">{assessedLevel ?? "Not assessed yet"}</h2>
      <p className="text-body-sm text-muted-foreground">{note}</p>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <Badge status="brand">Target: {targetLevel}</Badge>
        {assessedLevel ? null : (
          <Link
            href="/assessments"
            className={buttonVariants({
              size: "sm",
              className: "w-full sm:w-auto",
            })}
          >
            Start your assessment
          </Link>
        )}
      </div>
    </Card>
  );
}
