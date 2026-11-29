import { accepted } from "@/lib/http/responses";
import { parseBody, route } from "@/lib/http/handler";
import { resendVerificationSchema } from "@/modules/auth/auth.schemas";
import { authService } from "@/modules/auth/auth.service";

// POST /api/auth/resend-verification — public. 202 even for unknown emails.
export const POST = route(async (req) => {
  const input = await parseBody(req, resendVerificationSchema);
  return accepted(await authService.resendVerification(input));
});
