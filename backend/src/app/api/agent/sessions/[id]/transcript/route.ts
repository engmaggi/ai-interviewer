import { requireAgent } from "@/lib/auth/agent-guard";
import { parseBody, route } from "@/lib/http/handler";
import { noContent } from "@/lib/http/responses";
import { sessionIdParamSchema, transcriptSchema } from "@/modules/assessments/assessments.schemas";
import { assessmentsService } from "@/modules/assessments/assessments.service";

type Ctx = { params: Promise<{ id: string }> };

// POST /api/agent/sessions/{id}/transcript — voice agent only (shared secret).
// Body: every spoken answer so far; replaces the stored transcript until graded.
export const POST = route<Ctx>(async (req, { params }) => {
  requireAgent(req);
  const { id } = sessionIdParamSchema.parse(await params);
  const { turns } = await parseBody(req, transcriptSchema);
  await assessmentsService.recordTranscript(id, turns);
  return noContent();
});
