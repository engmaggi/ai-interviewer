import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";
import { AppError, UnauthorizedError } from "@/lib/errors";

function digest(value: string) {
  // Hash both sides so the comparison is constant-time whatever the lengths.
  return createHash("sha256").update(value).digest();
}

/**
 * Guard for routes only the voice agent may call (it runs on LiveKit Cloud, with
 * no user session). It must send `Authorization: Bearer <AGENT_API_SECRET>`.
 */
export function requireAgent(req: NextRequest): void {
  const secret = process.env.AGENT_API_SECRET;
  if (!secret || secret.length < 32) {
    throw new AppError(503, "AGENT_NOT_CONFIGURED", "Agent access is not configured on this server.");
  }

  const header = req.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice("Bearer ".length).trim() : "";
  if (!token || !timingSafeEqual(digest(token), digest(secret))) {
    throw new UnauthorizedError("Invalid agent credentials.", "AGENT_UNAUTHORIZED");
  }
}
