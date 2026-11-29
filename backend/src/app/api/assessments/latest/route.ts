import { requireUser } from "@/lib/auth/guards";
import { route } from "@/lib/http/handler";
import { ok } from "@/lib/http/responses";
import { assessmentsService } from "@/modules/assessments/assessments.service";

// GET /api/assessments/latest — the caller's latest graded interview report
// (their skill profile). 404 NO_ASSESSMENT until they finish one.
export const GET = route(async () => {
  const user = await requireUser();
  return ok(await assessmentsService.latestReport(user.id));
});
