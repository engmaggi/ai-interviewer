import { requireUser } from "@/lib/auth/guards";
import { parseQuery, route } from "@/lib/http/handler";
import { ok } from "@/lib/http/responses";
import { listTopicsQuerySchema } from "@/modules/questions/questions.schemas";
import { questionsService } from "@/modules/questions/questions.service";

// GET /api/questions/topics?assessmentDomain=official&difficulty=medium — topics that have questions.
export const GET = route(async (req) => {
  const user = await requireUser();
  const query = parseQuery(req, listTopicsQuerySchema);
  return ok(await questionsService.listTopics(user.id, query));
});
