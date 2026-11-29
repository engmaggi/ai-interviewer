import type { CodingQuestion } from "@/features/code-ide/types";

export type QuestionType = CodingQuestion["questionType"];

/** `GET /api/questions/topics` item: a topic that has questions, and which kinds. */
export type InterviewTopic = {
  code: string;
  label: string;
  questionTypes: QuestionType[];
};

export type Submission = { code: string; explanation: string };
export type FollowUp = { question: string; answer: string };

export type RespondInput = {
  questionId: string;
  submission: Submission;
  followUps: FollowUp[];
};

/** All scores are 0–100. `feedback` is null when it could not be generated. */
export type Evaluation = {
  score: number;
  solutionScore: number;
  reasoningScore: number;
  feedback: {
    summary: string;
    strengths: string[];
    improvements: string[];
  } | null;
};

/** `POST /api/interviews/respond`: the next follow-up, or the evaluation once all are answered. */
export type RespondResult = {
  questionId: string;
  totalFollowUps: number;
} & (
  | { followUp: string; isComplete: false; evaluation: null }
  | { followUp: null; isComplete: true; evaluation: Evaluation }
);
