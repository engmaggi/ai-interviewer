import "server-only";
import type { AssessedLevel, Prisma } from "@/generated/prisma/client";
import { prisma } from "@/db/prisma";
import { withUserContext } from "@/db/with-user-context";
import type { InterviewAnswer, ModelReport } from "./assessments.schemas";

/**
 * Candidates can only READ their own attempts (RLS); every write here runs as
 * the server (owner role), after the service has validated the request.
 * Writes are conditional on the attempt's status, so a graded attempt can
 * never be changed again.
 */
export const assessmentsRepository = {
  create(data: {
    userId: string;
    questionId: string;
    questionVersion: number;
    assessmentDomain: Prisma.AssessmentAttemptCreateInput["assessmentDomain"];
    candidateCode: string;
    codeScore: number;
    codeFeedback: string;
    firstFollowUp: string | null;
  }) {
    return prisma.assessmentAttempt.create({ data, select: { id: true } });
  },

  /** The candidate's own attempt, read under RLS (null if missing or not theirs). */
  findOwn(userId: string, attemptId: string) {
    return withUserContext(userId, (tx) =>
      tx.assessmentAttempt.findUnique({ where: { id: attemptId } }),
    );
  },

  /** The candidate's most recently graded interview (official) attempt, read under RLS. */
  findLatestGradedOfficial(userId: string) {
    return withUserContext(userId, (tx) =>
      tx.assessmentAttempt.findFirst({
        where: { userId, assessmentDomain: "official", status: "graded" },
        orderBy: { gradedAt: "desc" },
      }),
    );
  },

  /** Question text and competency used for grading (server-only read, any status). */
  findQuestionVersion(questionId: string, version: number) {
    return prisma.question.findUnique({
      where: { questionId_version: { questionId, version } },
      select: {
        title: true,
        questionPrompt: true,
        competency: { select: { competencyName: true } },
      },
    });
  },

  /**
   * Stores the voice agent's transcript. Returns false when the attempt does not
   * exist or is already graded (nothing is written then).
   */
  async saveTranscript(attemptId: string, turns: InterviewAnswer[]): Promise<boolean> {
    const { count } = await prisma.assessmentAttempt.updateMany({
      where: { id: attemptId, status: { in: ["submitted", "interviewing"] } },
      data: { interviewTranscript: turns, status: "interviewing" },
    });
    return count === 1;
  },

  /** Stores the grade once. Returns false if another request graded it first. */
  async saveGrade(attemptId: string, report: ModelReport): Promise<boolean> {
    const { count } = await prisma.assessmentAttempt.updateMany({
      where: { id: attemptId, status: { not: "graded" } },
      data: {
        status: "graded",
        assessedLevel: report.assessedLevel,
        overallScore: Math.round(report.overallScore),
        interviewScore:
          report.interviewScore === null ? null : Math.round(report.interviewScore),
        report,
        gradedAt: new Date(),
      },
    });
    return count === 1;
  },

  /** Level from the candidate's latest graded interview (official) attempt, if any. */
  async latestOfficialLevel(userId: string): Promise<AssessedLevel | null> {
    const latest = await withUserContext(userId, (tx) =>
      tx.assessmentAttempt.findFirst({
        where: { userId, assessmentDomain: "official", status: "graded" },
        orderBy: { gradedAt: "desc" },
        select: { assessedLevel: true },
      }),
    );
    return latest?.assessedLevel ?? null;
  },
};
