import type { MockFollowUpQuestion } from "../types";

/**
 * Stand-in for the real interview agent (lives on another branch).
 * Same response shape we expect from the backend later.
 */
export function getMockFollowUpQuestion(
  codingQuestionId: string,
): MockFollowUpQuestion {
  return {
    questionId: `follow-up-${codingQuestionId}`,
    turnIndex: 1,
    totalTurns: 3,
    prompt:
      "Walk me through how your searchable list updates when the user types. Where does the filter run, and what happens when nothing matches?",
  };
}
