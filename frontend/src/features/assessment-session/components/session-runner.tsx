"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Loader2, Mic, RotateCcw } from "lucide-react";

import { Alert } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { resultsHref } from "@/features/assessment-results/routes";
import { CodeIdeLazy } from "@/features/code-ide/components/code-ide-lazy";
import { ApiError } from "@/lib/api/client";

import { sessionQueryOptions, submitAnswer } from "../api";
import { sessionInterviewHref } from "../routes";
import type { AssessmentSession } from "../types";
import { ConceptualAnswer } from "./conceptual-answer";
import { SessionProgress } from "./session-progress";

const BACK_ROUTE: Record<AssessmentSession["domain"], string> = {
  official: "/assessments",
  practice: "/practice",
};

function SessionHeader({ session }: { session: AssessmentSession }) {
  return (
    <header className="flex flex-col gap-2">
      <h1 className="text-heading-md text-foreground sm:text-heading-lg">
        {session.domain === "official"
          ? "Interview assessment"
          : "Practice session"}
      </h1>
      <p className="text-body-md text-muted-foreground">
        Answer each question in order — answers are locked once saved. A short
        voice interview about your answers follows the last one.
      </p>
    </header>
  );
}

/** All questions answered: the next step is the voice interview (or the results). */
function SessionComplete({ session }: { session: AssessmentSession }) {
  const graded = session.status === "graded";
  return (
    <Card padding="none" className="items-start gap-3 p-4 sm:p-6">
      <CardTitle className="text-heading-md">
        {graded ? "This session is graded" : "All answers saved"}
      </CardTitle>
      <CardDescription className="max-w-xl text-body-md">
        {graded
          ? "Your results are ready."
          : "Next, the AI interviewer asks you three short questions about your answers. Find a quiet place and allow your microphone."}
      </CardDescription>
      <Link
        href={
          graded
            ? resultsHref(session.sessionId)
            : sessionInterviewHref(session.sessionId)
        }
        className={buttonVariants({
          size: "lg",
          className: "mt-2 w-full sm:w-auto",
        })}
      >
        {graded ? (
          <>
            See your results <ArrowRight aria-hidden />
          </>
        ) : (
          <>
            <Mic aria-hidden /> Start the voice interview
          </>
        )}
      </Link>
    </Card>
  );
}

/** Runs a session: one question at a time (IDE for coding, text for conceptual). */
export function SessionRunner({ sessionId }: { sessionId: string }) {
  const queryClient = useQueryClient();
  const options = sessionQueryOptions(sessionId);
  const sessionQuery = useQuery(options);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  if (sessionQuery.isPending) {
    return (
      <div
        className="flex items-center justify-center gap-2 py-16 text-body-sm text-muted-foreground"
        role="status"
      >
        <Loader2 className="size-4 animate-spin" aria-hidden />
        Loading your session…
      </div>
    );
  }

  if (sessionQuery.isError) {
    const notFound =
      sessionQuery.error instanceof ApiError &&
      sessionQuery.error.status === 404;
    return notFound ? (
      <Card padding="none" className="mx-auto w-full max-w-lg gap-4 p-4 sm:p-6">
        <CardTitle>Session not found</CardTitle>
        <CardDescription>
          This session doesn&apos;t exist or isn&apos;t yours.
        </CardDescription>
        <Link
          href="/assessments"
          className={buttonVariants({ className: "w-full sm:w-fit" })}
        >
          Go to assessments
        </Link>
      </Card>
    ) : (
      <Alert className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <p>{sessionQuery.error.message}</p>
        <Button
          type="button"
          variant="outline"
          onClick={() => void sessionQuery.refetch()}
          leadingIcon={<RotateCcw />}
          className="w-full sm:w-auto"
        >
          Try again
        </Button>
      </Alert>
    );
  }

  const session = sessionQuery.data;
  const current = session.questions.find(
    (q) => q.position === session.currentPosition,
  );

  async function save(answer: string): Promise<boolean> {
    if (!current) return false;
    if (!answer.trim()) {
      setError("Write an answer before saving.");
      return false;
    }
    setSaving(true);
    setError("");
    try {
      const next = await submitAnswer(sessionId, current.position, answer);
      queryClient.setQueryData(options.queryKey, next);
      window.scrollTo({ top: 0, behavior: "smooth" });
      return true;
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Your answer could not be saved.",
      );
      return false;
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      <SessionHeader session={session} />
      <SessionProgress session={session} />

      {!current?.question ? (
        <SessionComplete session={session} />
      ) : current.kind === "coding" ? (
        <CodeIdeLazy
          // A new question needs a fresh editor (Sandpack keeps its own file state).
          key={current.position}
          question={current.question}
          submitLabel={
            current.position === session.totalQuestions
              ? "Save and finish"
              : "Save and continue"
          }
          submittedMessage="Answer saved."
          onSubmit={(submission) => save(submission)}
        />
      ) : (
        <ConceptualAnswer
          key={current.position}
          question={current.question}
          isLast={current.position === session.totalQuestions}
          saving={saving}
          onSave={save}
        />
      )}

      {error ? <Alert>{error}</Alert> : null}

      <Link
        href={BACK_ROUTE[session.domain]}
        className="w-fit text-label-md text-muted-foreground hover:text-foreground"
      >
        Leave and continue later
      </Link>
    </div>
  );
}
