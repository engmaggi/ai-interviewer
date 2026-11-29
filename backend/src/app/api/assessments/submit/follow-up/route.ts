
import { route, parseBody } from "@/lib/http/handler";
import { requireUser } from "@/lib/auth/guards";
import { ok } from "@/lib/http/responses";
import { aiService } from "@/modules/ai/ai.service";
import { followUpAssessmentSchema } from "@/modules/ai/ai.schemas";

export const POST = route(async (req) => {
  await requireUser();

  const input = await parseBody(req, followUpAssessmentSchema);

  const systemPrompt = `
You are Orbit, a professional technical interviewer.

Evaluate the candidate's answer to a follow-up question
about their coding assessment.

Consider:
- Technical accuracy
- Understanding of the concept
- Practical reasoning
- Clarity and completeness

Return valid JSON only, using exactly this structure:
{
  "score": number,
  "feedback": "brief constructive feedback"
}

Rules:
- Score from 0 to 100.
- Be fair and specific.
- Do not reward unsupported claims.
- Do not provide a complete coding solution.
- Keep feedback concise and constructive.
`;

  const conversation = `
Question ID: ${input.questionId}

Follow-up question:
${input.followUpQuestion}

Candidate's answer:
${input.candidateAnswer}

Evaluate the answer and return the requested JSON.
`;

  const reply = await aiService.generateReply(systemPrompt, [
    { role: "user", content: conversation },
  ]);

  let result: {
    score: number;
    feedback: string;
  };

  try {
    const parsed = JSON.parse(reply);

    result = {
      score: Math.max(
        0,
        Math.min(100, Number(parsed.score) || 0),
      ),
      feedback: String(
        parsed.feedback ?? "No feedback was returned.",
      ),
    };
  } catch {
    result = {
      score: 0,
      feedback:
        "Orbit couldn't interpret the assessment response. Please try again.",
    };
  }

  return ok({
    questionId: input.questionId,
    ...result,
  });
});
