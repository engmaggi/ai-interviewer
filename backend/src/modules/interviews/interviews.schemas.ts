import { z } from "zod";
import { FOLLOW_UP_COUNT } from "./interviews.constants";

/** Keep in sync with frontend/src/features/interview/constants.ts. */
export const MAX_CODE_LENGTH = 12_000;
export const MAX_ANSWER_LENGTH = 4_000;

export const interviewResponseSchema = z
  .strictObject({
    questionId: z.string().trim().min(1).max(100),
    /** The first answer: code from the IDE, a written explanation, or both. */
    submission: z.strictObject({
      code: z.string().trim().max(MAX_CODE_LENGTH),
      explanation: z.string().trim().max(MAX_ANSWER_LENGTH),
    }),
    /** Follow-ups asked so far with the candidate's answers, oldest first. */
    followUps: z
      .array(
        z.strictObject({
          question: z.string().trim().min(1).max(10_000),
          answer: z.string().trim().min(1).max(MAX_ANSWER_LENGTH),
        }),
      )
      .max(FOLLOW_UP_COUNT),
  })
  .refine(({ submission }) => submission.code !== "" || submission.explanation !== "", {
    path: ["submission"],
    message: "Provide code or an explanation.",
  });

export type InterviewResponseInput = z.infer<typeof interviewResponseSchema>;
