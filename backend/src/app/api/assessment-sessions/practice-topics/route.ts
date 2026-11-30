import { requireUser } from "@/lib/auth/guards";
import { route } from "@/lib/http/handler";
import { ok } from "@/lib/http/responses";
import { assessmentsService } from "@/modules/assessments/assessments.service";

// GET /api/assessment-sessions/practice-topics — topics a practice session can focus on.
export const GET = route(async () => {
  const user = await requireUser();
  return ok(await assessmentsService.practiceTopics(user.id));
});
