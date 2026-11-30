import { requireUser } from "@/lib/auth/guards";
import { parseBody, route } from "@/lib/http/handler";
import { created } from "@/lib/http/responses";
import { startSessionSchema } from "@/modules/assessments/assessments.schemas";
import { assessmentsService } from "@/modules/assessments/assessments.service";

// POST /api/assessment-sessions — starts a session (2 coding + 2 conceptual questions).
// Body: { domain: "official" | "practice", topic? } (topic: practice only).
export const POST = route(async (req) => {
  const user = await requireUser();
  const input = await parseBody(req, startSessionSchema);
  return created(await assessmentsService.start(user.id, input));
});
