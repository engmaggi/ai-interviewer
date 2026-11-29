"use client";

import { useEffect, useState } from "react";

/**
 * The agent normally joins in 2–10 s (a cold worker on Windows took ~9 s in the
 * logs), so 15 s without it means it is offline or stuck.
 */
export const AGENT_JOIN_TIMEOUT_MS = 15_000;

/**
 * True once `waiting` has stayed true for `timeoutMs`.
 * Pass "connected to the room, but no agent yet". It flips back to false as
 * soon as the agent arrives.
 */
export function useAgentJoinTimeout(
  waiting: boolean,
  timeoutMs = AGENT_JOIN_TIMEOUT_MS,
) {
  const [timedOut, setTimedOut] = useState(false);

  useEffect(() => {
    if (!waiting) return;
    const id = setTimeout(() => setTimedOut(true), timeoutMs);
    return () => clearTimeout(id);
  }, [waiting, timeoutMs]);

  return waiting && timedOut;
}
