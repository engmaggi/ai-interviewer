import "server-only";
import { prisma } from "@/db/prisma";
import type { Prisma } from "@/generated/prisma/client";
import type { ListQuestionsQuery, ListTopicsQuery } from "./questions.schemas";

/**
 * Explicit allow-list of columns. Server-only columns (expected answer, rubric,
 * validation notes, access rule) are not listed here AND are not granted to the
 * `authenticated` database role, so they cannot be read even by mistake.
 */
const candidateVisible = {
  questionId: true,
  version: true,
  questionType: true,
  assessmentDomain: true,
  topic: true,
  title: true,
  questionPrompt: true,
  starterCode: true,
  visibleExample: true,
  difficulty: true,
  targetProficiency: true,
  tags: true,
  competency: { select: { competencyId: true, competencyName: true } },
} satisfies Prisma.QuestionSelect;

export type QuestionRow = Prisma.QuestionGetPayload<{ select: typeof candidateVisible }>;

export const questionsRepository = {
  /**
   * Must run on a transaction from `withUserContext`, so Row Level Security applies
   * (only `published` rows are visible). Voice follow-up templates are AI prompt
   * patterns, not questions a candidate answers, so they are left out.
   */
  list(tx: Prisma.TransactionClient, query: ListQuestionsQuery): Promise<QuestionRow[]> {
    return tx.question.findMany({
      where: {
        assessmentDomain: query.assessmentDomain,
        topic: query.topic,
        difficulty: query.difficulty,
        questionType: { not: "voice_followup_template" },
      },
      orderBy: [{ questionId: "asc" }, { version: "desc" }],
      select: candidateVisible,
    });
  },

  /** The topic and type of every matching question, without its content. */
  listTopics(tx: Prisma.TransactionClient, query: ListTopicsQuery) {
    return tx.question.findMany({
      where: {
        assessmentDomain: query.assessmentDomain,
        difficulty: query.difficulty,
        questionType: { not: "voice_followup_template" },
      },
      distinct: ["topic", "questionType"],
      orderBy: [{ topic: "asc" }, { questionType: "asc" }],
      select: { topic: true, questionType: true },
    });
  },

  /**
   * Privileged read (bypasses RLS) of the server-only columns, for grading on the server.
   * The result must never reach a client.
   */
  findGradingGuide(questionId: string, version: number) {
    return prisma.question.findUnique({
      where: { questionId_version: { questionId, version } },
      select: { expectedAnswerOrEvidence: true, evaluationRubric: true },
    });
  },

    async findByQuestionId(
    tx: Prisma.TransactionClient,
    questionId: string,
  ): Promise<QuestionRow | null> {
    return tx.question.findFirst({
      where: {
        questionId,
        authoringStatus: "published",
        questionType: { not: "voice_followup_template" },
      },
      orderBy: { version: "desc" },
      select: candidateVisible,
    });
  },
};
