import "server-only";
import { NotFoundError, UpstreamError } from "@/lib/errors";
import { aiService } from "@/modules/ai/ai.service";
import { questionsService } from "@/modules/questions/questions.service";
import { assessmentsRepository } from "./assessments.repository";
import {
  assessmentReportSchema,
  interviewAnswerSchema,
  type AssessmentReport,
  type InterviewAnswer,
  type ModelReport,
  type SubmitAttemptInput,
  type SubmittedAttempt,
} from "./assessments.schemas";

/* ---------- Step 1: code review ---------- */

const CODE_REVIEW_PROMPT = `
You are Orbit, a professional technical coding assessor.

Evaluate the candidate's submitted code against the coding task.
Consider correctness, requirement coverage, readability, and React best practices.

Return valid JSON only, using exactly this structure:
{
  "score": number,
  "feedback": "brief constructive feedback",
  "followUp": "exactly one adaptive follow-up question"
}

Rules:
- Score from 0 to 100.
- Be fair and specific to the submitted code.
- Do not claim the code was executed.
- If the code is incomplete or incorrect, explain the main gap constructively.
- Ask one follow-up question that probes a missing concept or a deeper practical trade-off.
- Do not reveal a complete solution.
`;

type CodeReview = { score: number; feedback: string; followUp: string };

async function reviewCode(
  question: { questionId: string; title: string; prompt: string },
  candidateCode: string,
): Promise<CodeReview> {
  const conversation = `
Question ID: ${question.questionId}
Task title: ${question.title}

Task requirements:
${question.prompt}

Candidate's submitted code:
${candidateCode}

Evaluate this submission and return the requested JSON.
`;

  const reply = await aiService.generateReply(
    CODE_REVIEW_PROMPT,
    [{ role: "user", content: conversation }],
    { json: true },
  );

  try {
    const parsed = JSON.parse(reply);
    const feedback = String(parsed.feedback ?? "").trim();
    if (!feedback) throw new Error("empty feedback");
    return {
      score: Math.max(0, Math.min(100, Math.round(Number(parsed.score) || 0))),
      feedback,
      followUp: String(parsed.followUp ?? "").trim(),
    };
  } catch {
    // Nothing is stored: a made-up 0/100 would count against the candidate.
    throw new UpstreamError("Your code could not be reviewed. Please submit again.");
  }
}

/* ---------- Step 3: grading ---------- */

const GRADING_PROMPT = `
You are Orbit, a fair, evidence-based frontend assessor.

You receive all evidence from one coding assessment attempt:
the task, the candidate's code, an earlier automated code review,
and the candidate's spoken answers to follow-up questions about their code.

Judge the candidate's demonstrated level from this evidence only.
Spoken answers are speech-to-text transcripts: ignore filler words and
transcription errors, judge the reasoning.

Return valid JSON only, exactly this shape:
{
  "assessedLevel": "junior" | "junior_plus" | "mid" | "mid_plus" | "senior",
  "overallScore": number 0-100,
  "interviewScore": number 0-100, or null when there are no spoken answers,
  "competencies": [{ "name": string, "level": 1 | 2 | 3 | 4 }],
  "strengths": [string],
  "gaps": [string],
  "confidence": "low" | "medium" | "high",
  "confidenceNote": string,
  "summary": string
}

Rules:
- Rubric levels: 1 Basic, 2 Developing, 3 Proficient, 4 Advanced.
- Rate exactly these competencies, in this order, using these names:
  "<COMPETENCY>", "Problem solving", "Code quality",
  "Edge cases & testing", "Trade-off reasoning", "Communication".
  Rate "Trade-off reasoning" and "Communication" from the spoken answers;
  with no spoken answers give them level 1.
- overallScore weighs the code about 60% and the spoken answers about 40%.
  With no spoken answers, base it on the code only.
- strengths and gaps: 1 to 3 short phrases each (max 8 words), specific to this evidence.
- confidence reflects how much evidence there is: one task with no or few
  spoken answers can never be "high".
- confidenceNote: one short sentence explaining the confidence.
- summary: two sentences, addressed to the candidate ("You ...").
- Never reveal a full solution.
`;

type GradingEvidence = {
  questionId: string;
  title: string;
  prompt: string;
  competency: string;
  candidateCode: string;
  codeScore: number;
  codeFeedback: string;
  interview: InterviewAnswer[];
};

function buildEvidence(e: GradingEvidence): string {
  const interview = e.interview.length
    ? e.interview
        .map((turn, i) => `Q${i + 1}: ${turn.question}\nA${i + 1}: ${turn.answer}`)
        .join("\n\n")
    : "(The candidate gave no spoken answers.)";

  return `
Question ID: ${e.questionId}
Competency: ${e.competency}
Task title: ${e.title}

Task requirements:
${e.prompt}

Candidate's submitted code:
${e.candidateCode}

Automated code review (score ${e.codeScore}/100):
${e.codeFeedback}

Spoken follow-up interview:
${interview}
`;
}

async function gradeEvidence(evidence: GradingEvidence): Promise<ModelReport> {
  const reply = await aiService.generateReply(
    GRADING_PROMPT.replace("<COMPETENCY>", evidence.competency),
    [{ role: "user", content: buildEvidence(evidence) }],
    // The report is longer than a chat reply, and gpt-oss reasons before answering.
    { json: true, maxTokens: 4096 },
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
    interviewScore: evidence.interview.length ? parsed.data.interviewScore : null,
  };
}

/** Transcript as stored; anything malformed is dropped rather than trusted. */
function readTranscript(value: unknown): InterviewAnswer[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((turn) => {
    const parsed = interviewAnswerSchema.safeParse(turn);
    return parsed.success ? [parsed.data] : [];
  });
}

function toReport(
  attempt: { id: string; questionId: string; codeScore: number },
  report: ModelReport,
): AssessmentReport {
  return { ...report, attemptId: attempt.id, questionId: attempt.questionId, codeScore: attempt.codeScore };
}

export const assessmentsService = {
  /**
   * Reviews the code of a published question the candidate can see and starts
   * an attempt. The question text comes from the bank, never from the request.
   */
  async submit(userId: string, input: SubmitAttemptInput): Promise<SubmittedAttempt> {
    const question = await questionsService.findByQuestionId(userId, input.questionId);
    if (!question || question.questionType !== "coding_challenge") {
      throw new NotFoundError("This coding challenge doesn't exist or isn't published.");
    }

    const review = await reviewCode(question, input.candidateCode);
    const attempt = await assessmentsRepository.create({
      userId,
      questionId: question.questionId,
      questionVersion: question.version,
      assessmentDomain: question.assessmentDomain,
      candidateCode: input.candidateCode,
      codeScore: review.score,
      codeFeedback: review.feedback,
      firstFollowUp: review.followUp || null,
    });

    return {
      attemptId: attempt.id,
      questionId: question.questionId,
      score: review.score,
      feedback: review.feedback,
      followUp: review.followUp,
    };
  },

  /** Stores the voice agent's transcript (every answer so far) on an open attempt. */
  async recordTranscript(attemptId: string, turns: InterviewAnswer[]): Promise<void> {
    const saved = await assessmentsRepository.saveTranscript(attemptId, turns);
    if (!saved) throw new NotFoundError("Attempt not found or already graded.");
  },

  /**
   * Grades the candidate's own attempt from the stored evidence, once. Calling
   * it again returns the stored report, so refreshing the results page is free.
   */
  async evaluate(userId: string, attemptId: string): Promise<AssessmentReport> {
    const attempt = await assessmentsRepository.findOwn(userId, attemptId);
    if (!attempt) throw new NotFoundError("Attempt not found.");

    if (attempt.status === "graded" && attempt.report) {
      return toReport(attempt, attempt.report as ModelReport);
    }

    const question = await assessmentsRepository.findQuestionVersion(
      attempt.questionId,
      attempt.questionVersion,
    );
    if (!question) throw new NotFoundError("The attempt's question no longer exists.");

    const report = await gradeEvidence({
      questionId: attempt.questionId,
      title: question.title,
      prompt: question.questionPrompt,
      competency: question.competency.competencyName,
      candidateCode: attempt.candidateCode,
      codeScore: attempt.codeScore,
      codeFeedback: attempt.codeFeedback,
      interview: readTranscript(attempt.interviewTranscript),
    });

    const saved = await assessmentsRepository.saveGrade(attempt.id, report);
    if (!saved) {
      // Graded by a concurrent request: return that grade, not ours.
      const fresh = await assessmentsRepository.findOwn(userId, attemptId);
      if (fresh?.report) return toReport(fresh, fresh.report as ModelReport);
    }
    return toReport(attempt, report);
  },

  /**
   * The candidate's current skill profile: the report of their latest graded
   * interview (official) attempt. Practice attempts don't set the level.
   */
  async latestReport(userId: string): Promise<AssessmentReport> {
    const attempt = await assessmentsRepository.findLatestGradedOfficial(userId);
    if (!attempt?.report) throw new NotFoundError("No graded assessment yet.", "NO_ASSESSMENT");
    return toReport(attempt, attempt.report as ModelReport);
  },
};
