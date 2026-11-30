import { Code2, MessageSquareText } from "lucide-react";

import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";

import type { QuestionScore } from "../types";

/** One row per question: kind, title, score bar and one line of feedback. */
export function QuestionScoresCard({ scores }: { scores: QuestionScore[] }) {
  if (scores.length === 0) return null;

  return (
    <Card padding="none" className="gap-5 p-4 sm:p-6">
      <CardHeader>
        <CardTitle className="text-heading-md">Your answers</CardTitle>
        <CardDescription className="text-body-sm">
          How each answer was scored, before the voice interview.
        </CardDescription>
      </CardHeader>

      <ol className="flex flex-col divide-y divide-border">
        {scores.map((q) => {
          const Icon = q.kind === "coding" ? Code2 : MessageSquareText;
          return (
            <li
              key={q.position}
              className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:grid sm:grid-cols-[minmax(0,1fr)_10rem_3.5rem] sm:items-center sm:gap-4"
            >
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 text-label-sm text-muted-foreground uppercase">
                  <Icon className="size-3" aria-hidden />
                  {q.kind === "coding" ? "Coding" : "Conceptual"} · Question{" "}
                  {q.position}
                </p>
                <p className="text-body-md text-foreground">{q.title}</p>
                {q.feedback ? (
                  <p className="mt-0.5 text-body-sm text-muted-foreground">
                    {q.feedback}
                  </p>
                ) : null}
              </div>
              <Progress
                value={q.score}
                max={100}
                label={`${q.title} score`}
                tone={q.score >= 70 ? "success" : "brand"}
              />
              <p className="text-heading-sm text-foreground tabular-nums sm:text-right">
                {q.score}
                <span className="text-body-sm text-muted-foreground">/100</span>
              </p>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}
