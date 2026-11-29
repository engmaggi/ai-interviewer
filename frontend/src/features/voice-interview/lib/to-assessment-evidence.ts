import type { AssessmentEvidence } from "@/features/assessment-results/types";

import type { InterviewAnswer, VoiceInterviewContext } from "../types";

/** Combines the submitted code, its review, and the spoken answers for grading. */
export function toAssessmentEvidence(
  context: VoiceInterviewContext,
  transcript: InterviewAnswer[],
): AssessmentEvidence {
  return {
    questionId: context.questionId,
    title: context.questionTitle,
    prompt: context.questionPrompt,
    competency: context.competency ?? context.questionTitle,
    candidateCode: context.solution ?? "",
    // Only missing if the code review was skipped; grade the interview on its own.
    codeReview: context.codeReview ?? {
      score: 0,
      feedback: "No automated code review was available.",
    },
    interview: transcript.filter(
      (turn) => turn.question.trim() && turn.answer.trim(),
    ),
  };
}
