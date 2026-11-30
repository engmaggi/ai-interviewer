import { requireUser } from "@/lib/auth/guards";
import { parseQuery, route } from "@/lib/http/handler";
import { ok } from "@/lib/http/responses";
import { currentSessionQuerySchema } from "@/modules/assessments/assessments.schemas";
import { assessmentsService } from "@/modules/assessments/assessments.service";

// GET /api/assessment-sessions/current?domain=official — the caller's unfinished
// session of that domain, to resume it. 404 NO_SESSION when there is none.
export const GET = route(async (req) => {
  const user = await requireUser();
  const { domain } = parseQuery(req, currentSessionQuerySchema);
  return ok(await assessmentsService.current(user.id, domain));
});
