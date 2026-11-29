"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import {
  RESULTS_ROUTE,
  saveAttemptEvidence,
} from "@/features/assessment-results/lib/attempt-storage";

import { usePendingInterview } from "../hooks/use-pending-interview";
import { clearInterviewContext } from "../lib/interview-handoff";
import { toAssessmentEvidence } from "../lib/to-assessment-evidence";
import { VoiceInterviewPanel } from "./voice-interview-panel";

const PLAYGROUND_ROUTE = "/assessments/playground";

/** Voice interview page body: starts the interview for the solution just submitted. */
export function VoiceInterviewScreen() {
  const router = useRouter();
  const { ready, interview } = usePendingInterview();
  // Bumped by "Try again": remounting the panel opens a fresh room and a new agent.
  const [attempt, setAttempt] = useState(0);

  if (!ready) {
    return (
      <div
        className="flex justify-center py-16 text-muted-foreground"
        role="status"
      >
        <Loader2 className="size-5 animate-spin" aria-hidden />
        <span className="sr-only">Loading your interview…</span>
      </div>
    );
  }

  if (!interview) {
    return (
      <Card padding="none" className="mx-auto w-full max-w-lg gap-4 p-4 sm:p-6">
        <CardTitle>No submitted solution yet</CardTitle>
        <CardDescription>
          The AI interview asks about code you just submitted. Solve a challenge
          first, then submit it to start the interview.
        </CardDescription>
        <Link
          href={PLAYGROUND_ROUTE}
          className={buttonVariants({ className: "w-full sm:w-fit" })}
        >
          Go to the coding challenge
        </Link>
      </Card>
    );
  }

  return (
    <VoiceInterviewPanel
      key={attempt}
      interview={interview}
      onRestart={() => setAttempt((current) => current + 1)}
      onFinish={(transcript) => {
        saveAttemptEvidence(toAssessmentEvidence(interview, transcript));
        clearInterviewContext();
        router.push(RESULTS_ROUTE);
      }}
    />
  );
}
