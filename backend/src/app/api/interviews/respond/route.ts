import { requireUser } from "@/lib/auth/guards";
import { parseBody, route } from "@/lib/http/handler";
import { ok } from "@/lib/http/responses";
import { interviewResponseSchema } from "@/modules/interviews/interviews.schemas";
import { interviewsService } from "@/modules/interviews/interviews.service";

// POST /api/interviews/respond — signed-in users only. Returns the next follow-up question.
export const POST = route(async (req) => {
  const user = await requireUser();
  const input = await parseBody(req, interviewResponseSchema);
  return ok(await interviewsService.respond(user.id, user.email, input));
});
