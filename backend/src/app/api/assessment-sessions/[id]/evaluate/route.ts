import { requireUser } from "@/lib/auth/guards";
import { route } from "@/lib/http/handler";
import { ok } from "@/lib/http/responses";
import { sessionIdParamSchema } from "@/modules/assessments/assessments.schemas";
import { assessmentsService } from "@/modules/assessments/assessments.service";

type Ctx = { params: Promise<{ id: string }> };

// POST /api/assessment-sessions/{id}/evaluate — grades the session once from its
// stored answers and interview transcript; later calls return the stored report.
export const POST = route<Ctx>(async (_req, { params }) => {
  const user = await requireUser();
  const { id } = sessionIdParamSchema.parse(await params);
  return ok(await assessmentsService.evaluate(user.id, id));
});
