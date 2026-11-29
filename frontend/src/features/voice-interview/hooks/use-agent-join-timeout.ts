"use client";

import { useEffect, useState } from "react";

/**
 * A running agent joins in 2–10 s, but on LiveKit Cloud's free (Build) plan an
 * idle agent is shut down and takes 10–20 s to start for the next session.
 * 30 s without it means it is offline or stuck.
 */
export const AGENT_JOIN_TIMEOUT_MS = 30_000;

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
