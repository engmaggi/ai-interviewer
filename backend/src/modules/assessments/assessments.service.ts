import "server-only";
import { UpstreamError } from "@/lib/errors";
import { aiService } from "@/modules/ai/ai.service";
import {
  assessmentReportSchema,
  type AssessmentEvaluationInput,
  type AssessmentReport,
} from "./assessments.schemas";

const SYSTEM_PROMPT = `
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
  "<COMPETENCY> fundamentals", "Problem solving", "Code quality",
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

function buildEvidence(input: AssessmentEvaluationInput): string {
  const interview = input.interview.length
    ? input.interview
        .map((turn, i) => `Q${i + 1}: ${turn.question}\nA${i + 1}: ${turn.answer}`)
        .join("\n\n")
    : "(The candidate gave no spoken answers.)";

  return `
Question ID: ${input.questionId}
Competency: ${input.competency}
Task title: ${input.title}

Task requirements:
${input.prompt}

Candidate's submitted code:
${input.candidateCode}

Automated code review (score ${input.codeReview.score}/100):
${input.codeReview.feedback}

Spoken follow-up interview:
${interview}
`;
}

export const assessmentsService = {
  /** Grades a whole attempt (code + voice interview) into a level report. */
  async evaluate(input: AssessmentEvaluationInput): Promise<AssessmentReport> {
    const reply = await aiService.generateReply(
      SYSTEM_PROMPT.replace("<COMPETENCY>", input.competency),
      [{ role: "user", content: buildEvidence(input) }],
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

    const report = parsed.data;
    return {
      ...report,
      // A score for answers that were never given would be invented.
      interviewScore: input.interview.length ? report.interviewScore : null,
      questionId: input.questionId,
      codeScore: input.codeReview.score,
    };
  },
};
