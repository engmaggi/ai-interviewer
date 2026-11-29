import { route, parseBody } from "@/lib/http/handler";
import { requireUser } from "@/lib/auth/guards";
import { ok } from "@/lib/http/responses";
import { aiService } from "@/modules/ai/ai.service";
import { codingAssessmentSchema } from "@/modules/ai/ai.schemas";

export const POST = route(async (req) => {
  await requireUser();

  const input = await parseBody(req, codingAssessmentSchema);

  const systemPrompt = `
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

  const conversation = `
Question ID: ${input.questionId}
Task title: ${input.title}

Task requirements:
${input.prompt}

Candidate's submitted code:
${input.candidateCode}

Evaluate this submission and return the requested JSON.
`;

  const reply = await aiService.generateReply(systemPrompt, [
    { role: "user", content: conversation },
  ]);

  let result: {
    score: number;
    feedback: string;
    followUp: string;
  };

  try {
    const parsed = JSON.parse(reply);
    result = {
      score: Math.max(0, Math.min(100, Number(parsed.score) || 0)),
      feedback: String(parsed.feedback ?? ""),
      followUp: String(parsed.followUp ?? ""),
    };
  } catch {
    result = {
      score: 0,
      feedback: "The assessment response could not be interpreted. Please try submitting again.",
      followUp: "How would you approach testing this solution against edge cases?",
    };
  }

  return ok({
    questionId: input.questionId,
    ...result,
  });
});
