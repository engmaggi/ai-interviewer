import { requireUser } from "@/lib/auth/guards";
import { route } from "@/lib/http/handler";
import { ok } from "@/lib/http/responses";
import { assessmentsService } from "@/modules/assessments/assessments.service";

// GET /api/assessment-sessions/stats — how many sessions the caller has finished
// (official ever and this month, practice). The level and competencies come
// from GET /api/assessments/latest.
export const GET = route(async () => {
  const user = await requireUser();
  return ok(await assessmentsService.stats(user.id));
});
