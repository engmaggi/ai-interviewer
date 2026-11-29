"use client";

import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { cn } from "@/lib/utils";

import type { CodingQuestion } from "../types";

type ChallengePickerProps = {
  questions: CodingQuestion[];
  value: string;
  onChange: (questionId: string) => void;
  className?: string;
};

/** Switches the coding challenge shown in the IDE. Hidden when there is only one. */
export function ChallengePicker({
  questions,
  value,
  onChange,
  className,
}: ChallengePickerProps) {
  if (questions.length < 2) return null;

  return (
    <div className={cn("flex w-full flex-col gap-1.5 sm:max-w-sm", className)}>
      <Label htmlFor="coding-challenge">Challenge</Label>
      <Select
        id="coding-challenge"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        {questions.map((question) => (
          <option key={question.questionId} value={question.questionId}>
            {question.questionId} · {question.title}
          </option>
        ))}
      </Select>
    </div>
  );
}
