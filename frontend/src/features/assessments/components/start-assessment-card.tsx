"use client";

import { Clock, Code2, MessageSquareText, Mic } from "lucide-react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { useStartSession } from "@/features/assessment-session/hooks/use-start-session";

const STEPS = [
  {
    icon: Code2,
    title: "2 coding challenges",
    description: "Solve them in the browser IDE.",
  },
  {
    icon: MessageSquareText,
    title: "2 conceptual questions",
    description: "Explain your reasoning in writing.",
  },
  {
    icon: Mic,
    title: "A short voice interview",
    description: "Three follow-up questions about your answers.",
  },
];

/**
 * Starts the official interview assessment. Questions are picked by the backend
 * for the candidate's level and above.
 */
export function StartAssessmentCard() {
  const { start, starting, error } = useStartSession();

  return (
    <Card padding="none" className="gap-5 p-4 sm:p-6">
      <div className="flex flex-col gap-1.5">
        <CardTitle className="text-heading-md">Interview assessment</CardTitle>
        <CardDescription className="text-body-md">
          Questions are picked for your level. Answer them in order — each
          answer is locked once saved — then talk them through with the AI
          interviewer. Your result sets your assessed level.
        </CardDescription>
      </div>

      <ol className="grid gap-3 sm:grid-cols-3">
        {STEPS.map(({ icon: Icon, title, description }) => (
          <li
            key={title}
            className="flex items-start gap-3 rounded-md border border-border p-3"
          >
            <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-primary-soft text-primary">
              <Icon className="size-4" aria-hidden />
            </span>
            <span>
              <span className="block text-label-md text-foreground">
                {title}
              </span>
              <span className="block text-body-sm text-muted-foreground">
                {description}
              </span>
            </span>
          </li>
        ))}
      </ol>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex items-center gap-1.5 text-body-sm text-muted-foreground">
          <Clock className="size-3.5" aria-hidden />
          About 45 minutes. You can leave and continue later.
        </p>
        <Button
          type="button"
          size="lg"
          loading={starting === "official"}
          onClick={() => void start("official")}
          className="w-full sm:w-auto"
        >
          Start assessment
        </Button>
      </div>

      {error ? <Alert>{error}</Alert> : null}
    </Card>
  );
}
