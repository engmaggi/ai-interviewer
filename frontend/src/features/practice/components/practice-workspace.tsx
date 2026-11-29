"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Loader2 } from "lucide-react";

import { Alert } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { codingChallengesQueryOptions } from "@/features/code-ide/api";
import { ChallengePicker } from "@/features/code-ide/components/challenge-picker";
import { CodeIdeLazy } from "@/features/code-ide/components/code-ide-lazy";
import { useStartVoiceInterview } from "@/features/voice-interview/hooks/use-start-voice-interview";

import { PRACTICE_ROUTE, practiceQuestionHref } from "../routes";

function BackLink() {
  return (
    <Link
      href={PRACTICE_ROUTE}
      className="flex w-fit items-center gap-1.5 text-label-md text-muted-foreground hover:text-foreground"
    >
      <ArrowLeft className="size-3.5" aria-hidden />
      All practice questions
    </Link>
  );
}

/**
 * IDE for one practice question. The picker lists the other practice
 * questions; submitting runs the same flow as the assessment: AI code review,
 * then the voice interview.
 */
export function PracticeWorkspace({ questionId }: { questionId: string }) {
  const router = useRouter();
  const questions = useQuery(codingChallengesQueryOptions("practice"));
  const { submit, reviewing, error } = useStartVoiceInterview();

  if (questions.isPending) {
    return (
      <div
        className="flex items-center justify-center gap-2 py-16 text-body-sm text-muted-foreground"
        role="status"
      >
        <Loader2 className="size-4 animate-spin" aria-hidden />
        Loading practice question…
      </div>
    );
  }

  const list = questions.data ?? [];
  const question = list.find((item) => item.questionId === questionId);

  if (!question) {
    return (
      <div className="flex flex-col gap-4">
        <BackLink />
        <Alert>
          {questions.isError
            ? questions.error.message
            : "This practice question doesn't exist or isn't published."}
        </Alert>
        <Link
          href={PRACTICE_ROUTE}
          className={buttonVariants({ className: "w-full sm:w-fit" })}
        >
          Browse practice questions
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <BackLink />
        <ChallengePicker
          questions={list}
          value={question.questionId}
          onChange={(nextId) => router.push(practiceQuestionHref(nextId))}
        />
      </div>

      <CodeIdeLazy
        // A new question needs a fresh editor (Sandpack keeps its own file state).
        key={question.questionId}
        question={question}
        onSubmit={(submission) => submit(question, submission)}
      />

      {reviewing ? (
        <p className="text-body-sm text-muted-foreground" role="status">
          Orbit is reviewing your code…
        </p>
      ) : null}
      {error ? <Alert>{error}</Alert> : null}
    </div>
  );
}
