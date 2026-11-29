import { requireUser } from "@/lib/auth/guards";
import { parseBody, route } from "@/lib/http/handler";
import { created } from "@/lib/http/responses";
import { submitAttemptSchema } from "@/modules/assessments/assessments.schemas";
import { assessmentsService } from "@/modules/assessments/assessments.service";

// POST /api/assessments/submit — AI code review of a coding challenge; starts an attempt.
export const POST = route(async (req) => {
  const user = await requireUser();
  const input = await parseBody(req, submitAttemptSchema);
  return created(await assessmentsService.submit(user.id, input));
});
