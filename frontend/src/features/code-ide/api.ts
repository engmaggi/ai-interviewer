import { queryOptions } from "@tanstack/react-query";

import { api } from "@/lib/api/client";

import type { CodingAssessmentResult, CodingQuestion } from "./types";

/** Topics with a coding sandbox setup (see `getSandboxSetup`). */
const SUPPORTED_TOPICS = [
  "javascript",
  "typescript",
  "react",
  "html_css",
  "testing",
  "performance",
  "accessibility",
] as const;
/** `official` = the interview assessment · `practice` = open practice. */
export type ChallengeDomain = "official" | "practice";

/**
 * Published coding challenges of one domain from `GET /api/questions`, in
 * question id order. The endpoint filters by one topic, so this asks per topic.
 */
export function codingChallengesQueryOptions(domain: ChallengeDomain) {
  return queryOptions({
    queryKey: ["questions", "coding-challenges", domain, SUPPORTED_TOPICS],
    queryFn: async () => {
      const lists = await Promise.all(
        SUPPORTED_TOPICS.map((topic) =>
          api.get<CodingQuestion[]>(
            `/api/questions?${new URLSearchParams({ assessmentDomain: domain, topic })}`,
          ),
        ),
      );
      return lists
        .flat()
        .filter((question) => question.questionType === "coding_challenge")
        .sort((a, b) => a.questionId.localeCompare(b.questionId));
    },
    staleTime: 5 * 60 * 1000,
  });
}

/** Sends the candidate's code for AI review. Throws `ApiError` on failure. */
export function submitCodingAssessment(
  question: Pick<CodingQuestion, "questionId" | "title" | "prompt">,
  candidateCode: string,
) {
  return api.post<CodingAssessmentResult>("/api/assessments/submit", {
    questionId: question.questionId,
    title: question.title,
    prompt: question.prompt,
    candidateCode,
  });
}
