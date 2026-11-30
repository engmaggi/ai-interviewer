import { requireUser } from "@/lib/auth/guards";
import { route } from "@/lib/http/handler";
import { ok } from "@/lib/http/responses";
import { sessionIdParamSchema } from "@/modules/assessments/assessments.schemas";
import { assessmentsService } from "@/modules/assessments/assessments.service";

type Ctx = { params: Promise<{ id: string }> };

// GET /api/assessment-sessions/{id} — the caller's session (questions after the
// current one stay hidden).
export const GET = route<Ctx>(async (_req, { params }) => {
  const user = await requireUser();
  const { id } = sessionIdParamSchema.parse(await params);
  return ok(await assessmentsService.get(user.id, id));
});
