import "server-only";
import { ForbiddenError, NotFoundError } from "@/lib/errors";
import { createRateLimiter } from "@/lib/rate-limit";
import { aiService } from "@/modules/ai/ai.service";
import { profilesService } from "@/modules/profiles/profiles.service";
import { questionsService } from "@/modules/questions/questions.service";
import {
  DIFFICULTY_BY_SENIORITY,
  FOLLOW_UP_COUNT,
  FOLLOW_UPS_PER_HOUR,
  INTERVIEW_DOMAIN,
  SCORES_PER_HOUR,
} from "./interviews.constants";
import { buildInterviewContext, FOLLOW_UP_SYSTEM_PROMPT } from "./interviews.prompts";
import type { InterviewResponseInput } from "./interviews.schemas";
import { evaluateInterview } from "./interviews.scoring";

const HOUR_MS = 60 * 60 * 1000;
const followUpLimiter = createRateLimiter("interview questions", FOLLOW_UPS_PER_HOUR, HOUR_MS);
const scoreLimiter = createRateLimiter("interview scores", SCORES_PER_HOUR, HOUR_MS);

/** Runs `work` against the user's budget. Failed calls are not counted. */
async function limited<T>(limiter: typeof followUpLimiter, userId: string, work: () => Promise<T>): Promise<T> {
  const giveBack = limiter.take(userId);
  try {
    return await work();
  } catch (err) {
    giveBack();
    throw err;
  }
}

export const interviewsService = {
  /** Returns the next follow-up question, or the final evaluation once all have been answered. */
  async respond(userId: string, email: string | null, input: InterviewResponseInput) {
    const [profile, question] = await Promise.all([
      profilesService.getOwn(userId, email),
      questionsService.findByQuestionId(userId, input.questionId),
    ]);

    if (!question || question.assessmentDomain !== INTERVIEW_DOMAIN) {
      throw new NotFoundError("Interview question not found.", "QUESTION_NOT_FOUND");
    }
    if (question.difficulty !== DIFFICULTY_BY_SENIORITY[profile.targetSeniority]) {
      throw new ForbiddenError("This question does not match your seniority level.", "SENIORITY_MISMATCH");
    }

    const base = { questionId: question.questionId, totalFollowUps: FOLLOW_UP_COUNT };
    const context = buildInterviewContext(question, profile.targetSeniority, input);

    if (input.followUps.length >= FOLLOW_UP_COUNT) {
      const guide = await questionsService.getGradingGuide(question.questionId, question.version);
      const evaluation = await limited(scoreLimiter, userId, () => evaluateInterview(context, guide));
      return { ...base, isComplete: true, followUp: null, evaluation };
    }

    const message = JSON.stringify({
      ...context,
      nextFollowUp: `${input.followUps.length + 1} of ${FOLLOW_UP_COUNT}`,
    });
    const followUp = await limited(followUpLimiter, userId, () =>
      aiService.generateReply(FOLLOW_UP_SYSTEM_PROMPT, message),
    );
    return { ...base, isComplete: false, followUp, evaluation: null };
  },
};
