import { Card, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

import { padTwo } from "../lib/format-duration";
import type { FollowUpProgress } from "../types";

type DiscussionCardProps = {
  className?: string;
  /** Titles of the session's questions. */
  questionTitles: string[];
  progress: FollowUpProgress | null;
  /** Question text the interviewer asked, keyed by follow-up turn (1-based). */
  questionsByTurn: Record<number, string>;
};

/** "What we're discussing": the session's questions and each follow-up as it is asked. */
export function DiscussionCard({
  className,
  questionTitles,
  progress,
  questionsByTurn,
}: DiscussionCardProps) {
  const totalTurns = progress?.totalTurns ?? 0;

  return (
    <Card padding="none" className={cn("gap-0 p-4 sm:p-6", className)}>
      <CardTitle>What we&apos;re discussing</CardTitle>
      <p className="mt-4 text-body-sm text-muted-foreground">
        Your answers to:
      </p>
      <ul className="mt-1.5 flex list-disc flex-col gap-0.5 pl-4 text-body-sm text-muted-foreground">
        {questionTitles.map((title) => (
          <li key={title}>{title}</li>
        ))}
      </ul>

      {totalTurns > 0 ? (
        <ol className="mt-4 flex flex-col gap-4">
          {Array.from({ length: totalTurns }, (_, index) => {
            const turn = index + 1;
            const question = questionsByTurn[turn];
            const isCurrent =
              !progress?.isComplete && progress?.turnIndex === turn;

            return (
              <li
                key={turn}
                aria-current={isCurrent ? "step" : undefined}
                className={cn(
                  "flex gap-2 text-body-sm",
                  isCurrent
                    ? "text-primary"
                    : question
                      ? "text-foreground"
                      : "text-muted-foreground",
                )}
              >
                <span className="shrink-0 font-medium tabular-nums">
                  {padTwo(turn)}
                </span>
                <span className="line-clamp-3">
                  {question ?? "Upcoming question"}
                </span>
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="mt-4 text-body-sm text-muted-foreground">
          Questions appear here as the interviewer asks them.
        </p>
      )}
    </Card>
  );
}
