import { requireAgent } from "@/lib/auth/agent-guard";
import { route } from "@/lib/http/handler";
import { ok } from "@/lib/http/responses";
import { sessionIdParamSchema } from "@/modules/assessments/assessments.schemas";
import { assessmentsService } from "@/modules/assessments/assessments.service";

type Ctx = { params: Promise<{ id: string }> };

// GET /api/agent/sessions/{id} — voice agent only (shared secret): the session's
// questions and answers, so the interviewer can ask about them.
export const GET = route<Ctx>(async (req, { params }) => {
  requireAgent(req);
  const { id } = sessionIdParamSchema.parse(await params);
  return ok(await assessmentsService.agentContext(id));
});
