import { requireUser } from "@/lib/auth/guards";
import { parseBody, route } from "@/lib/http/handler";
import { ok } from "@/lib/http/responses";
import { answerSchema, sessionIdParamSchema } from "@/modules/assessments/assessments.schemas";
import { assessmentsService } from "@/modules/assessments/assessments.service";

type Ctx = { params: Promise<{ id: string }> };

// POST /api/assessment-sessions/{id}/answers — locks the current question's answer.
// Body: { position, answer }. Questions are answered strictly in order.
export const POST = route<Ctx>(async (req, { params }) => {
  const user = await requireUser();
  const { id } = sessionIdParamSchema.parse(await params);
  const input = await parseBody(req, answerSchema);
  return ok(await assessmentsService.answer(user.id, id, input));
});
