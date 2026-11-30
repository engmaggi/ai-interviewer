import "server-only";
import type { AssessedLevel, Prisma } from "@/generated/prisma/client";
import { prisma } from "@/db/prisma";
import { withUserContext } from "@/db/with-user-context";
import type { InterviewAnswer, ModelReport, SessionDomain } from "./assessments.schemas";

/** The question fields a session needs (candidate-visible, plus the competency name). */
const questionForSession = {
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

const sessionWithQuestions = {
  questions: {
    orderBy: { position: "asc" },
    include: { question: { select: questionForSession } },
  },
} satisfies Prisma.AssessmentSessionInclude;

export type SessionRecord = Prisma.AssessmentSessionGetPayload<{
  include: typeof sessionWithQuestions;
}>;
export type SessionQuestionRecord = SessionRecord["questions"][number];

/**
 * Candidates can only READ their own sessions (RLS); every write here runs as
 * the server (owner role) after the service validated the request, and is
 * conditional on the session's status so finished steps can't be changed.
 */
export const assessmentsRepository = {
  create(data: {
    userId: string;
    domain: SessionDomain;
    focusTopic: Prisma.AssessmentSessionCreateInput["focusTopic"];
    questions: { questionId: string; version: number }[];
  }) {
    return prisma.assessmentSession.create({
      data: {
        userId: data.userId,
        assessmentDomain: data.domain,
        focusTopic: data.focusTopic ?? null,
        questions: {
          create: data.questions.map((q, i) => ({
            position: i + 1,
            questionId: q.questionId,
            questionVersion: q.version,
          })),
        },
      },
      select: { id: true },
    });
  },

  /** The candidate's own session with its questions, under RLS (null if missing or not theirs). */
  findOwn(userId: string, sessionId: string): Promise<SessionRecord | null> {
    return withUserContext(userId, (tx) =>
      tx.assessmentSession.findUnique({ where: { id: sessionId }, include: sessionWithQuestions }),
    );
  },

  /** The candidate's latest unfinished session of a domain (to resume it). */
  findCurrent(userId: string, domain: SessionDomain) {
    return withUserContext(userId, (tx) =>
      tx.assessmentSession.findFirst({
        where: { userId, assessmentDomain: domain, status: { not: "graded" } },
        orderBy: { createdAt: "desc" },
        select: { id: true },
      }),
    );
  },

  /** The candidate's latest graded official session (their skill profile). */
  findLatestGradedOfficial(userId: string): Promise<SessionRecord | null> {
    return withUserContext(userId, (tx) =>
      tx.assessmentSession.findFirst({
        where: { userId, assessmentDomain: "official", status: "graded" },
        orderBy: { gradedAt: "desc" },
        include: sessionWithQuestions,
      }),
    );
  },

  /** For the voice agent (no user session): any session, server-side read. */
  findForAgent(sessionId: string): Promise<SessionRecord | null> {
    return prisma.assessmentSession.findUnique({
      where: { id: sessionId },
      include: sessionWithQuestions,
    });
  },

  /**
   * Locks the answer of one question, only if it is still unanswered and the
   * session is still answering. When it was the last one, the session moves on
   * to the interview. Returns false when nothing was written.
   */
  async saveAnswer(sessionId: string, position: number, answer: string): Promise<boolean> {
    return prisma.$transaction(async (tx) => {
      const { count } = await tx.assessmentSessionQuestion.updateMany({
        where: {
          sessionId,
          position,
          answeredAt: null,
          session: { status: "answering" },
        },
        data: { answer, answeredAt: new Date() },
      });
      if (count !== 1) return false;

      const remaining = await tx.assessmentSessionQuestion.count({
        where: { sessionId, answeredAt: null },
      });
      if (remaining === 0) {
        await tx.assessmentSession.update({
          where: { id: sessionId },
          data: { status: "interviewing", answersCompletedAt: new Date() },
        });
      }
      return true;
    });
  },

  /** Stores the agent's transcript while the interview is open. */
  async saveTranscript(sessionId: string, turns: InterviewAnswer[]): Promise<boolean> {
    const { count } = await prisma.assessmentSession.updateMany({
      where: { id: sessionId, status: "interviewing" },
      data: { interviewTranscript: turns },
    });
    return count === 1;
  },

  /** Stores the grade once. Returns false if another request graded it first. */
  async saveGrade(sessionId: string, report: ModelReport): Promise<boolean> {
    const { count } = await prisma.assessmentSession.updateMany({
      where: { id: sessionId, status: "interviewing" },
      data: {
        status: "graded",
        assessedLevel: report.assessedLevel,
        overallScore: Math.round(report.overallScore),
        answersScore: Math.round(report.answersScore),
        interviewScore:
          report.interviewScore === null ? null : Math.round(report.interviewScore),
        report,
        gradedAt: new Date(),
      },
    });
    return count === 1;
  },

  /** How many sessions the candidate has finished (graded), per domain and this month. */
  countGraded(userId: string, since: Date) {
    return withUserContext(userId, async (tx) => {
      const graded = { userId, status: "graded" as const };
      const [official, officialSince, practice] = await Promise.all([
        tx.assessmentSession.count({ where: { ...graded, assessmentDomain: "official" } }),
        tx.assessmentSession.count({
          where: { ...graded, assessmentDomain: "official", gradedAt: { gte: since } },
        }),
        tx.assessmentSession.count({ where: { ...graded, assessmentDomain: "practice" } }),
      ]);
      return { official, officialSince, practice };
    });
  },

  /** Level from the candidate's latest graded official session, if any. */
  async latestOfficialLevel(userId: string): Promise<AssessedLevel | null> {
    const latest = await withUserContext(userId, (tx) =>
      tx.assessmentSession.findFirst({
        where: { userId, assessmentDomain: "official", status: "graded" },
        orderBy: { gradedAt: "desc" },
        select: { assessedLevel: true },
      }),
    );
    return latest?.assessedLevel ?? null;
  },
};
