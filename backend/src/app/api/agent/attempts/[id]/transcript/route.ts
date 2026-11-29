import { requireAgent } from "@/lib/auth/agent-guard";
import { parseBody, route } from "@/lib/http/handler";
import { noContent } from "@/lib/http/responses";
import {
  attemptIdParamSchema,
  transcriptSchema,
} from "@/modules/assessments/assessments.schemas";
import { assessmentsService } from "@/modules/assessments/assessments.service";

type Ctx = { params: Promise<{ id: string }> };

// POST /api/agent/attempts/{id}/transcript — voice agent only (shared secret).
// Body: every answer so far; replaces the stored transcript until the attempt is graded.
export const POST = route<Ctx>(async (req, { params }) => {
  requireAgent(req);
  const { id } = attemptIdParamSchema.parse(await params);
  const { turns } = await parseBody(req, transcriptSchema);
  await assessmentsService.recordTranscript(id, turns);
  return noContent();
});
