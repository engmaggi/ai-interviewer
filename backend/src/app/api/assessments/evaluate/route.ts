import { requireUser } from "@/lib/auth/guards";
import { parseBody, route } from "@/lib/http/handler";
import { ok } from "@/lib/http/responses";
import { evaluateAttemptSchema } from "@/modules/assessments/assessments.schemas";
import { assessmentsService } from "@/modules/assessments/assessments.service";

// POST /api/assessments/evaluate — grades the caller's attempt from its stored
// evidence (code review + the agent's transcript). Idempotent: once graded, the
// stored report is returned.
export const POST = route(async (req) => {
  const user = await requireUser();
  const { attemptId } = await parseBody(req, evaluateAttemptSchema);
  return ok(await assessmentsService.evaluate(user.id, attemptId));
});
