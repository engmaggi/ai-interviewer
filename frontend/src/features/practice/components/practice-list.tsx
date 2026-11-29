"use client";

import { useQuery } from "@tanstack/react-query";
import { Loader2, RotateCcw } from "lucide-react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { codingChallengesQueryOptions } from "@/features/code-ide/api";

import { PracticeQuestionCard } from "./practice-question-card";

/** Grid of practice questions: 1 column on mobile, 2 on tablet, 3 on desktop. */
export function PracticeList() {
  const questions = useQuery(codingChallengesQueryOptions("practice"));

  if (questions.isPending) {
    return (
      <div
        className="flex items-center justify-center gap-2 py-16 text-body-sm text-muted-foreground"
        role="status"
      >
        <Loader2 className="size-4 animate-spin" aria-hidden />
        Loading practice questions…
      </div>
    );
  }

  if (questions.isError) {
    return (
      <Alert className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <p>{questions.error.message}</p>
        <Button
          type="button"
          variant="outline"
          onClick={() => void questions.refetch()}
          leadingIcon={<RotateCcw />}
          className="w-full sm:w-auto"
        >
          Try again
        </Button>
      </Alert>
    );
  }

  if (questions.data.length === 0) {
    return (
      <p className="py-16 text-center text-body-md text-muted-foreground">
        No practice questions are published yet.
      </p>
    );
  }

  return (
    <ul className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3 lg:gap-5">
      {questions.data.map((question) => (
        <li key={question.questionId}>
          <PracticeQuestionCard question={question} />
        </li>
      ))}
    </ul>
  );
}
