import { Check, Code2, MessageSquareText } from "lucide-react";

import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

import type { AssessmentSession } from "../types";

/**
 * Where the candidate is in the session. Mobile: "Question 2 of 4" + a bar.
 * Tablet and up: one step per question (done · current · locked).
 */
export function SessionProgress({ session }: { session: AssessmentSession }) {
  const answered = session.questions.filter((q) => q.answer !== null).length;
  const current = session.currentPosition;

  return (
    <nav aria-label="Session progress" className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3 sm:hidden">
        <p className="text-label-md text-foreground">
          {current
            ? `Question ${current} of ${session.totalQuestions}`
            : "All questions answered"}
        </p>
        <p className="text-body-sm text-muted-foreground">
          {answered}/{session.totalQuestions} saved
        </p>
      </div>
      <Progress
        className="sm:hidden"
        value={answered}
        max={session.totalQuestions}
        label="Questions answered"
      />

      <ol className="hidden gap-3 sm:grid sm:grid-cols-4">
        {session.questions.map((q) => {
          const done = q.answer !== null;
          const isCurrent = q.position === current;
          const Icon = q.kind === "coding" ? Code2 : MessageSquareText;
          return (
            <li
              key={q.position}
              aria-current={isCurrent ? "step" : undefined}
              className={cn(
                "flex items-center gap-2.5 rounded-md border px-3 py-2.5",
                isCurrent
                  ? "border-primary bg-primary-soft"
                  : done
                    ? "border-border bg-card"
                    : "border-dashed border-border bg-transparent",
              )}
            >
              <span
                aria-hidden
                className={cn(
                  "flex size-7 shrink-0 items-center justify-center rounded-full text-label-sm",
                  done
                    ? "bg-success text-white"
                    : isCurrent
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-muted-foreground",
                )}
              >
                {done ? <Check className="size-3.5" /> : q.position}
              </span>
              <span className="min-w-0">
                <span className="flex items-center gap-1 text-label-sm text-muted-foreground uppercase">
                  <Icon className="size-3" aria-hidden />
                  {q.kind === "coding" ? "Coding" : "Conceptual"}
                </span>
                <span className="block truncate text-body-sm text-foreground">
                  {q.question?.title ?? "Locked"}
                </span>
              </span>
              <span className="sr-only">
                {done
                  ? "answered"
                  : isCurrent
                    ? "current question"
                    : "not reached yet"}
              </span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
