"use client";

import { useState } from "react";

import { Alert } from "@/components/ui/alert";
import { CodeIdeLazy } from "@/features/code-ide/components/code-ide-lazy";
import { PLAYGROUND_ITEMS } from "@/features/code-ide/lib/playground-fixture";
import { getStarterCode } from "@/features/code-ide/lib/to-sandpack-files";
import type { CodingQuestion } from "@/features/code-ide/types";

import { MAX_CODE_LENGTH } from "../constants";
import type { Submission } from "../types";
import { AnswerField } from "./answer-field";

/** Sample props for questions whose component expects some. Module-level, so their identity is stable. */
const PREVIEW_PROPS: Record<string, Record<string, unknown>> = {
  "COD-04": { items: PLAYGROUND_ITEMS },
};

type AnswerStepProps = {
  question: CodingQuestion;
  isSubmitting: boolean;
  error?: string;
  onSubmit: (submission: Submission) => void;
};

/**
 * First answer, always with the code IDE. Coding challenges need code and may add an
 * explanation; every other question needs a written answer and may add code.
 */
export function AnswerStep({ question, isSubmitting, error, onSubmit }: AnswerStepProps) {
  const [text, setText] = useState("");
  const [validationError, setValidationError] = useState<string>();

  const isCoding = question.questionType === "coding_challenge";
  const message = validationError ?? error;

  function validate(code: string, explanation: string) {
    if (isCoding && !code) return "Write your solution before submitting.";
    if (!isCoding && !explanation) return "Write your answer before submitting.";
    if (code.length > MAX_CODE_LENGTH) {
      return `Keep your code under ${MAX_CODE_LENGTH.toLocaleString("en")} characters.`;
    }
  }

  function handleSubmit(files: Record<string, string>) {
    const written = files["/Solution.js"]?.trim() ?? "";
    // An untouched editor on a written question is not part of the answer.
    const isUntouched = written === getStarterCode(question).trim();
    const code = !isCoding && isUntouched ? "" : written;
    const explanation = text.trim();

    const problem = validate(code, explanation);
    setValidationError(problem);
    if (!problem) onSubmit({ code, explanation });
  }

  return (
    <CodeIdeLazy
      question={question}
      previewProps={PREVIEW_PROPS[question.questionId]}
      isSubmitting={isSubmitting}
      submitLabel={isCoding ? "Submit solution" : "Submit answer"}
      onSubmit={handleSubmit}
    >
      <AnswerField
        label={
          isCoding
            ? "Explain your approach (optional)"
            : "Your answer (code above is optional)"
        }
        placeholder={
          isCoding
            ? "What did you choose, and why?"
            : "Take your time and explain your thinking…"
        }
        value={text}
        onChange={setText}
        disabled={isSubmitting}
      />
      {message && <Alert>{message}</Alert>}
    </CodeIdeLazy>
  );
}
