"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { submitCodingAssessment } from "@/features/code-ide/api";
import type { CodingQuestion } from "@/features/code-ide/types";

import {
  saveInterviewContext,
  VOICE_INTERVIEW_ROUTE,
} from "../lib/interview-handoff";

/**
 * Submit flow shared by the interview IDE and practice: AI code review, then
 * (only if it succeeds) the voice interview, which asks the review's follow-up first.
 * `submit` returns false on failure, so the IDE stays put and shows `error`.
 */
export function useStartVoiceInterview() {
  const router = useRouter();
  const [reviewing, setReviewing] = useState(false);
  const [error, setError] = useState("");

  async function submit(question: CodingQuestion, candidateCode: string) {
    if (!candidateCode.trim()) {
      setError("No solution code found. Write your code, then submit again.");
      return false;
    }

    setReviewing(true);
    setError("");
    try {
      const review = await submitCodingAssessment(question, candidateCode);
      saveInterviewContext({
        questionId: question.questionId,
        questionTitle: question.title,
        questionPrompt: question.prompt,
        competency: question.competency.name,
        solution: candidateCode,
        firstQuestion: review.followUp || undefined,
        codeReview: { score: review.score, feedback: review.feedback },
      });
      router.push(VOICE_INTERVIEW_ROUTE);
      return true;
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not submit your solution.",
      );
      return false;
    } finally {
      setReviewing(false);
    }
  }

  return { submit, reviewing, error, clearError: () => setError("") };
}
