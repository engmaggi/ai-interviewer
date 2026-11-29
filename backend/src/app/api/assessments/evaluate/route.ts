import { requireUser } from "@/lib/auth/guards";
import { parseBody, route } from "@/lib/http/handler";
import { ok } from "@/lib/http/responses";
import { assessmentEvaluationSchema } from "@/modules/assessments/assessments.schemas";
import { assessmentsService } from "@/modules/assessments/assessments.service";

// POST /api/assessments/evaluate — grades code + voice interview into a level report.
export const POST = route(async (req) => {
  await requireUser();
  const input = await parseBody(req, assessmentEvaluationSchema);
  return ok(await assessmentsService.evaluate(input));
});
