"use client";

import { RotateCcw, Terminal } from "lucide-react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type AgentStatusAlertProps = {
  /** `missing` = never joined in time · `left` = dropped mid-interview. */
  reason: "missing" | "left";
  onRestart: () => void;
  className?: string;
};

const COPY = {
  missing: {
    title: "The interviewer hasn't joined",
    description:
      "The AI interviewer didn't connect to this session. It may be offline right now. Try starting the interview again.",
  },
  left: {
    title: "The interviewer disconnected",
    description:
      "The AI interviewer left before the interview finished. Start again to continue with a new session.",
  },
} as const;

/** Tells the candidate the AI interviewer is not in the room, with a way to restart. */
export function AgentStatusAlert({
  reason,
  onRestart,
  className,
}: AgentStatusAlertProps) {
  const copy = COPY[reason];

  return (
    <Alert
      className={cn(
        "flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between",
        className,
      )}
    >
      <div className="flex flex-col gap-1">
        <p className="font-semibold">{copy.title}</p>
        <p>{copy.description}</p>
        {process.env.NODE_ENV === "development" ? (
          // Dev-only hint: the usual cause locally is that the Python agent isn't running.
          <p className="mt-1 flex items-start gap-1.5 text-muted-foreground">
            <Terminal className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            <span>
              Dev: is the voice agent running? Start it with{" "}
              <code className="font-mono text-code-sm">
                cd agent &amp;&amp; .venv\Scripts\python agent.py dev
              </code>
              , wait for &quot;registered worker&quot;, then try again.
            </span>
          </p>
        ) : null}
      </div>

      <Button
        type="button"
        variant="outline"
        onClick={onRestart}
        leadingIcon={<RotateCcw />}
        className="w-full sm:w-auto"
      >
        Try again
      </Button>
    </Alert>
  );
}
