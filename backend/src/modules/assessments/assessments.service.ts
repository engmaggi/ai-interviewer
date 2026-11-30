import "server-only";
import { AppError, ConflictError, NotFoundError, UpstreamError } from "@/lib/errors";
import { aiService } from "@/modules/ai/ai.service";
import { TOPIC_LABELS } from "@/modules/questions/questions.constants";
import { questionsService, toDto } from "@/modules/questions/questions.service";
import {
  assessmentsRepository,
  type SessionQuestionRecord,
  type SessionRecord,
} from "./assessments.repository";
import {
  assessmentReportSchema,
  interviewAnswerSchema,
  type AnswerInput,
  type AssessmentReport,
  type InterviewAnswer,
  type ModelReport,
  type PracticeTopic,
  type SessionDomain,
  type SessionStats,
  type SessionView,
  type StartSessionInput,
} from "./assessments.schemas";
import { pickSessionQuestions, questionKind, type QuestionKind } from "./pick-questions";

/* ---------- Views ---------- */

function kindOf(row: SessionQuestionRecord): QuestionKind {
  return questionKind(row.question.questionType) ?? "conceptual";
}

/** First unanswered position (questions are answered strictly in order). */
function currentPosition(session: SessionRecord): number | null {
  return session.questions.find((q) => !q.answeredAt)?.position ?? null;
}

function toView(session: SessionRecord): SessionView {
  const current = currentPosition(session);
  return {
    sessionId: session.id,
    domain: session.assessmentDomain as SessionDomain,
    focusTopic: session.focusTopic,
    status: session.status,
    totalQuestions: session.questions.length,
    currentPosition: current,
    questions: session.questions.map((q) => {
      // Linear exam: questions after the current one stay hidden.
      const visible = q.answeredAt !== null || q.position === current;
      return {
        position: q.position,
        kind: kindOf(q),
        question: visible ? toDto(q.question) : null,
        answer: q.answer,
      };
    }),
  };
}

/* ---------- Grading ---------- */

const GRADING_PROMPT = `
You are Orbit, a fair, evidence-based frontend assessor.

You receive one assessment session: several questions the candidate answered in
order (coding challenges answered with code, conceptual questions answered in
writing), then their spoken answers to follow-up questions about those answers.

Judge the candidate's demonstrated level from this evidence only. Code was not
executed: judge it by reading. Spoken answers are speech-to-text transcripts:
ignore filler words and transcription errors, judge the reasoning.

Return valid JSON only, exactly this shape:
{
  "assessedLevel": "junior" | "junior_plus" | "mid" | "mid_plus" | "senior",
  "overallScore": number 0-100,
  "answersScore": number 0-100,
  "interviewScore": number 0-100, or null when there are no spoken answers,
  "questionScores": [{ "position": number, "score": number 0-100, "feedback": string }],
  "competencies": [{ "name": string, "level": 1 | 2 | 3 | 4 }],
  "strengths": [string],
  "gaps": [string],
  "confidence": "low" | "medium" | "high",
  "confidenceNote": string,
  "summary": string
}

Rules:
- questionScores: one entry per question, using its position; feedback is one
  short constructive sentence. Never reveal a full solution.
- answersScore is the average quality of the written answers (code and text).
- Rubric levels: 1 Basic, 2 Developing, 3 Proficient, 4 Advanced.
- Rate exactly these competencies, in this order, using these names:
  <COMPETENCIES>, "Problem solving", "Code quality", "Trade-off reasoning", "Communication".
  Rate "Trade-off reasoning" and "Communication" mostly from the spoken answers;
  with no spoken answers, rate them from the written answers and say so in confidenceNote.
- overallScore weighs the written answers about 65% and the spoken answers about 35%.
  With no spoken answers, base it on the written answers only.
- strengths and gaps: 1 to 3 short phrases each (max 8 words), specific to this evidence.
- confidence reflects how much evidence there is.
- confidenceNote: one short sentence explaining the confidence.
- summary: two sentences, addressed to the candidate ("You ...").
`;

function buildEvidence(session: SessionRecord, interview: InterviewAnswer[]): string {
  const questions = session.questions
    .map((q) => {
      const kind = kindOf(q) === "coding" ? "Coding challenge" : "Conceptual question";
      return `## Question ${q.position} (${kind} · ${TOPIC_LABELS[q.question.topic]} · ${q.question.competency.competencyName})
Title: ${q.question.title}
Task: ${q.question.questionPrompt}

Candidate's answer:
${q.answer ?? "(no answer)"}`;
    })
    .join("\n\n");

  const spoken = interview.length
    ? interview.map((t, i) => `Q${i + 1}: ${t.question}\nA${i + 1}: ${t.answer}`).join("\n\n")
    : "(The candidate gave no spoken answers.)";

  return `${questions}\n\n## Spoken follow-up interview\n${spoken}\n`;
}

/** Transcript as stored; anything malformed is dropped rather than trusted. */
function readTranscript(value: unknown): InterviewAnswer[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((turn) => {
    const parsed = interviewAnswerSchema.safeParse(turn);
    return parsed.success ? [parsed.data] : [];
  });
}

async function gradeSession(session: SessionRecord): Promise<ModelReport> {
  const interview = readTranscript(session.interviewTranscript);
  const competencies = [
    ...new Set(session.questions.map((q) => q.question.competency.competencyName)),
  ]
    .map((name) => `"${name}"`)
    .join(", ");

  const reply = await aiService.generateReply(
    GRADING_PROMPT.replace("<COMPETENCIES>", competencies),
    [{ role: "user", content: buildEvidence(session, interview) }],
    // A whole session's report is long, and gpt-oss reasons before answering.
    { json: true, maxTokens: 6144 },
  );

  let raw: unknown;
  try {
    raw = JSON.parse(reply);
  } catch {
    throw new UpstreamError("The assessment could not be evaluated. Please try again.");
  }
  const parsed = assessmentReportSchema.safeParse(raw);
  if (!parsed.success) {
    throw new UpstreamError("The assessment could not be evaluated. Please try again.");
  }
  return {
    ...parsed.data,
    // A score for answers that were never given would be invented.
    interviewScore: interview.length ? parsed.data.interviewScore : null,
  };
}

function toReport(session: SessionRecord, report: ModelReport): AssessmentReport {
  const byPosition = new Map(report.questionScores.map((s) => [s.position, s]));
  return {
    ...report,
    sessionId: session.id,
    domain: session.assessmentDomain as SessionDomain,
    questionScores: session.questions.map((q) => ({
      position: q.position,
      title: q.question.title,
      kind: kindOf(q),
      score: Math.round(byPosition.get(q.position)?.score ?? 0),
      feedback: byPosition.get(q.position)?.feedback ?? "",
    })),
  };
}

async function ownSession(userId: string, sessionId: string): Promise<SessionRecord> {
  const session = await assessmentsRepository.findOwn(userId, sessionId);
  if (!session) throw new NotFoundError("Session not found.");
  return session;
}

export const assessmentsService = {
  /**
   * Starts a session: picks 2 coding + 2 conceptual questions from the domain's
   * pool (official: the candidate's level and above; practice: any level,
   * preferring the chosen topic).
   */
  async start(userId: string, input: StartSessionInput): Promise<SessionView> {
    const pool = await questionsService.sessionPool(userId, input.domain);
    const picked = pickSessionQuestions(pool, { focusTopic: input.topic });
    if (picked.length === 0) {
      throw new NotFoundError("No questions are available for this assessment yet.", "NO_QUESTIONS");
    }

    const { id } = await assessmentsRepository.create({
      userId,
      domain: input.domain,
      focusTopic: input.topic,
      questions: picked.map((q) => ({ questionId: q.questionId, version: q.version })),
    });
    return toView(await ownSession(userId, id));
  },

  async get(userId: string, sessionId: string): Promise<SessionView> {
    return toView(await ownSession(userId, sessionId));
  },

  /** The latest unfinished session of a domain, to resume it. */
  async current(userId: string, domain: SessionDomain): Promise<SessionView> {
    const current = await assessmentsRepository.findCurrent(userId, domain);
    if (!current) throw new NotFoundError("No session in progress.", "NO_SESSION");
    return toView(await ownSession(userId, current.id));
  },

  /** Locks the answer to the current question; the next one becomes visible. */
  async answer(userId: string, sessionId: string, input: AnswerInput): Promise<SessionView> {
    const session = await ownSession(userId, sessionId);
    if (session.status !== "answering") {
      throw new ConflictError("Every question of this session is already answered.", "SESSION_ANSWERED");
    }
    if (input.position !== currentPosition(session)) {
      throw new ConflictError("Answer the questions in order.", "NOT_CURRENT_QUESTION");
    }

    const saved = await assessmentsRepository.saveAnswer(sessionId, input.position, input.answer);
    if (!saved) throw new ConflictError("This answer was already saved.", "ALREADY_ANSWERED");
    return toView(await ownSession(userId, sessionId));
  },

  /** Topics practice sessions can focus on, with how many questions each has. */
  async practiceTopics(userId: string): Promise<PracticeTopic[]> {
    const pool = await questionsService.sessionPool(userId, "practice");
    const topics = new Map<string, PracticeTopic>();
    for (const q of pool) {
      const kind = questionKind(q.questionType);
      if (!kind) continue;
      const topic = topics.get(q.topic) ?? {
        code: q.topic,
        label: TOPIC_LABELS[q.topic],
        coding: 0,
        conceptual: 0,
      };
      topic[kind] += 1;
      topics.set(q.topic, topic);
    }
    return [...topics.values()].sort((a, b) => a.label.localeCompare(b.label));
  },

  /** For the voice agent: the session's questions and answers, once all are answered. */
  async agentContext(sessionId: string) {
    const session = await assessmentsRepository.findForAgent(sessionId);
    if (!session) throw new NotFoundError("Session not found.");
    if (session.status !== "interviewing") {
      throw new ConflictError("This session is not ready for its interview.", "NOT_INTERVIEWING");
    }
    return {
      sessionId: session.id,
      domain: session.assessmentDomain,
      questions: session.questions.map((q) => ({
        position: q.position,
        kind: kindOf(q),
        topic: TOPIC_LABELS[q.question.topic],
        title: q.question.title,
        prompt: q.question.questionPrompt,
        answer: q.answer ?? "",
      })),
    };
  },

  /** Stores the voice agent's transcript (every answer so far). */
  async recordTranscript(sessionId: string, turns: InterviewAnswer[]): Promise<void> {
    const saved = await assessmentsRepository.saveTranscript(sessionId, turns);
    if (!saved) throw new NotFoundError("Session not found or not in its interview.");
  },

  /**
   * Grades the candidate's own session from the stored evidence, once. Later
   * calls return the stored report, so refreshing the results page is free.
   */
  async evaluate(userId: string, sessionId: string): Promise<AssessmentReport> {
    const session = await ownSession(userId, sessionId);
    if (session.status === "graded" && session.report) {
      return toReport(session, session.report as ModelReport);
    }
    if (session.status === "answering") {
      throw new AppError(409, "SESSION_NOT_FINISHED", "Answer every question before your results.");
    }

    const report = await gradeSession(session);
    const saved = await assessmentsRepository.saveGrade(session.id, report);
    if (!saved) {
      // Graded by a concurrent request: return that grade, not ours.
      const fresh = await ownSession(userId, sessionId);
      if (fresh.report) return toReport(fresh, fresh.report as ModelReport);
    }
    return toReport(session, report);
  },

  /** How many sessions the candidate has finished (the dashboard's "Assessments" card). */
  async stats(userId: string): Promise<SessionStats> {
    const now = new Date();
    const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    const counts = await assessmentsRepository.countGraded(userId, monthStart);
    return {
      officialGraded: counts.official,
      officialGradedThisMonth: counts.officialSince,
      practiceGraded: counts.practice,
    };
  },

  /** The skill profile: the latest graded official session's report. */
  async latestReport(userId: string): Promise<AssessmentReport> {
    const session = await assessmentsRepository.findLatestGradedOfficial(userId);
    if (!session?.report) throw new NotFoundError("No graded assessment yet.", "NO_ASSESSMENT");
    return toReport(session, session.report as ModelReport);
  },
};
