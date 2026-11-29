import { queryOptions } from "@tanstack/react-query";

import type { CodingQuestion } from "@/features/code-ide/types";
import { api } from "@/lib/api/client";

import { INTERVIEW_DOMAIN, type InterviewDifficulty } from "./constants";
import type { InterviewTopic, RespondInput, RespondResult } from "./types";

export const interviewTopicsQueryOptions = (difficulty: InterviewDifficulty) =>
  queryOptions({
    queryKey: ["interview-topics", difficulty],
    queryFn: () => {
      const params = new URLSearchParams({
        assessmentDomain: INTERVIEW_DOMAIN,
        difficulty,
      });
      return api.get<InterviewTopic[]>(`/api/questions/topics?${params}`);
    },
  });

export const interviewApi = {
  questions: (topic: string, difficulty: InterviewDifficulty) => {
    const params = new URLSearchParams({
      assessmentDomain: INTERVIEW_DOMAIN,
      topic,
      difficulty,
    });
    return api.get<CodingQuestion[]>(`/api/questions?${params}`);
  },

  respond: (input: RespondInput) =>
    api.post<RespondResult>("/api/interviews/respond", input),
};
