"use client";

import { useId, useState } from "react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { QuestionPrompt } from "@/features/code-ide/components/question-prompt";
import type { CodingQuestion } from "@/features/code-ide/types";

const MIN_ANSWER_LENGTH = 20;

type ConceptualAnswerProps = {
  question: CodingQuestion;
  isLast: boolean;
  saving: boolean;
  /** Returns false when saving failed (the text stays for another try). */
  onSave: (answer: string) => Promise<boolean>;
};

/** A conceptual (technical knowledge / system design) question answered in writing. */
export function ConceptualAnswer({
  question,
  isLast,
  saving,
  onSave,
}: ConceptualAnswerProps) {
  const id = useId();
  const [answer, setAnswer] = useState("");
  const tooShort = answer.trim().length < MIN_ANSWER_LENGTH;

  return (
    <div className="flex flex-col gap-6">
      <QuestionPrompt question={question} />

      <Card padding="none" className="gap-3 p-4 sm:p-5">
        <Label htmlFor={id}>Your answer</Label>
        <textarea
          id={id}
          value={answer}
          onChange={(event) => setAnswer(event.target.value)}
          rows={10}
          maxLength={20000}
          placeholder="Explain your reasoning as you would to a colleague. Examples and trade-offs help."
          aria-describedby={`${id}-hint`}
          className="w-full resize-y rounded-control border border-input bg-card px-3 py-2.5 text-body-md text-foreground outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30"
        />
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p id={`${id}-hint`} className="text-body-sm text-muted-foreground">
            Answers are locked once saved. {answer.trim().length} characters
            {tooShort ? ` (at least ${MIN_ANSWER_LENGTH})` : ""}.
          </p>
          <Button
            type="button"
            loading={saving}
            disabled={tooShort}
            onClick={() => void onSave(answer.trim())}
            className="w-full sm:w-auto"
          >
            {isLast ? "Save and finish" : "Save and continue"}
          </Button>
        </div>
      </Card>
    </div>
  );
}
