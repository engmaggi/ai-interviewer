import { prisma } from "@/db/prisma";
import { ok } from "@/lib/http/responses";
import { route } from "@/lib/http/handler";

// GET /api/health — is the app up, and can it reach the database?
// `commit` is set by Render; the deploy workflow waits for it to change.
export const GET = route(async () => {
  await prisma.$queryRaw`SELECT 1`;
  return ok({ status: "ok", commit: process.env.RENDER_GIT_COMMIT ?? null });
});
