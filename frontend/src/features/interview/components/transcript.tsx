import { Fragment, type ReactNode } from "react";

import { cn } from "@/lib/utils";

import type { FollowUp, Submission } from "../types";

function Bubble({ from, children }: { from: "you" | "interviewer"; children: ReactNode }) {
  return (
    <div
      className={cn(
        "rounded-lg p-4 text-body-md",
        from === "you" ? "ml-6 bg-primary-soft" : "mr-6 bg-muted",
      )}
    >
      <p className="mb-1 text-label-md text-muted-foreground">
        {from === "you" ? "You" : "Interviewer"}
      </p>
      {children}
    </div>
  );
}

type TranscriptProps = {
  submission: Submission;
  followUps: FollowUp[];
  /** The follow-up waiting for an answer, if any. */
  pending?: string;
};

export function Transcript({ submission, followUps, pending }: TranscriptProps) {
  return (
    <div role="log" aria-label="Interview conversation" className="flex flex-col gap-3">
      <Bubble from="you">
        {submission.code && (
          <pre className="max-h-80 overflow-auto font-mono text-code-sm">
            <code>{submission.code}</code>
          </pre>
        )}
        {submission.explanation && (
          <p className="whitespace-pre-wrap">{submission.explanation}</p>
        )}
      </Bubble>

      {followUps.map(({ question, answer }, index) => (
        <Fragment key={index}>
          <Bubble from="interviewer">
            <p className="whitespace-pre-wrap">{question}</p>
          </Bubble>
          <Bubble from="you">
            <p className="whitespace-pre-wrap">{answer}</p>
          </Bubble>
        </Fragment>
      ))}

      {pending && (
        <Bubble from="interviewer">
          <p className="whitespace-pre-wrap">{pending}</p>
        </Bubble>
      )}
    </div>
  );
}
