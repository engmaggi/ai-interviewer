import { aiService, type ChatMessage } from "@/modules/ai/ai.service";
import { MAX_FOLLOW_UPS } from "@/modules/ai/ai.constants";
import { interviewResponseSchema } from "@/modules/ai/ai.schemas";
import { questionsService } from "@/modules/questions/questions.service";
import { NotFoundError } from "@/lib/errors";
import { route, parseBody } from "@/lib/http/handler";
import { requireUser } from "@/lib/auth/guards";
import { ok } from "@/lib/http/responses";

const systemPrompt = `
You are Orbit, a professional technical interviewer.

You are running a short follow-up conversation about one interview question.
Each time the candidate answers, ask the next adaptive follow-up question
based on the original question and EVERYTHING the candidate has said so far.

1. CORRECT RESPONSE
- Ask a deeper question about practical application, trade-offs,
  edge cases, or real-world use.

2. PARTIALLY CORRECT RESPONSE
- Identify the missing concept internally.
- Ask one targeted question that probes the gap.
- Do not reveal the expected answer.

3. WEAK OR INCORRECT RESPONSE
- Ask a simpler question that tests the underlying fundamentals.
- Do not immediately reveal the correct answer.
- Use a supportive, non-judgemental tone.

INTERVIEW RULES:
- Ask exactly ONE question per turn.
- Keep it concise and conversational.
- Do not combine multiple questions or give a list of examples.
- Never repeat or rephrase a question you already asked.
- Never ask about a topic the candidate already covered in any earlier answer.
- Move to a new aspect of the original question each turn.
- Never reveal expected answers, evaluation rubrics, or solutions.
- Do not provide feedback or explain the answer.
- Return only the follow-up question.
`;

export const POST = route(async (req) => {
  const user = await requireUser();
  const input = await parseBody(req, interviewResponseSchema);

  const question = await questionsService.findByQuestionId(user.id, input.questionId);

  if (!question) {
    throw new NotFoundError("Published question not found.", "QUESTION_NOT_FOUND");
  }

  // Follow-ups already asked, plus the one we are about to ask.
  const askedSoFar = input.history.filter((turn) => turn.role === "interviewer").length;
  const turnIndex = askedSoFar + 1;

  if (askedSoFar >= MAX_FOLLOW_UPS) {
    return ok({
      questionId: input.questionId,
      followUp: null,
      turnIndex: askedSoFar,
      totalTurns: MAX_FOLLOW_UPS,
      isComplete: true,
    });
  }

  const context = `
Original interview question:
${question.title}

Question details:
${question.prompt}
`;

  // Full conversation so the model knows what was already asked and answered.
  const turns = [...input.history, { role: "candidate" as const, text: input.candidateResponse }];
  const messages: ChatMessage[] = turns.map((turn, index) => ({
    role: turn.role === "candidate" ? "user" : "assistant",
    content:
      index === 0 && turn.role === "candidate"
        ? `${context}\nCandidate's response:\n${turn.text}`
        : turn.text,
  }));

  if (messages[0]?.role !== "user") {
    messages.unshift({ role: "user", content: context });
  }

  const reply = await aiService.generateReply(systemPrompt, messages);

  return ok({
    questionId: input.questionId,
    followUp: reply,
    turnIndex,
    totalTurns: MAX_FOLLOW_UPS,
    isComplete: false,
  });
});
