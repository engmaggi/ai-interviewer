"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { codingChallengesQueryOptions } from "@/features/code-ide/api";
import { ChallengePicker } from "@/features/code-ide/components/challenge-picker";
import { CodeIdeLazy } from "@/features/code-ide/components/code-ide-lazy";
import { useStartVoiceInterview } from "@/features/voice-interview/hooks/use-start-voice-interview";

/**
 * Coding challenge from the question bank (`GET /api/questions`).
 * Submit → AI code review → on success, the voice interview asks its follow-up.
 */
export default function AssessmentsPlaygroundPage() {
  // The interview assessment uses official questions; practice has its own page.
  const challenges = useQuery(codingChallengesQueryOptions("official"));
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const { submit, reviewing, error, clearError } = useStartVoiceInterview();

  const questions = challenges.data ?? [];
  const question =
    questions.find((item) => item.questionId === selectedId) ?? questions[0];

  if (challenges.isPending) {
    return (
      <div
        className="flex items-center justify-center gap-2 py-16 text-body-sm text-muted-foreground"
        role="status"
      >
        <Loader2 className="size-4 animate-spin" aria-hidden />
        Loading coding challenge…
      </div>
    );
  }

  if (challenges.isError || !question) {
    return (
      <Alert className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <p>
          {challenges.isError
            ? challenges.error.message
            : "No coding challenges are published yet."}
        </p>
        {challenges.isError ? (
          <Button
            type="button"
            variant="outline"
            onClick={() => void challenges.refetch()}
            className="w-full sm:w-auto"
          >
            Try again
          </Button>
        ) : null}
      </Alert>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <ChallengePicker
        questions={questions}
        value={question.questionId}
        onChange={(nextId) => {
          setSelectedId(nextId);
          clearError();
        }}
      />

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
