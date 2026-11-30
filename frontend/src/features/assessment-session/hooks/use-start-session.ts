"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { startSession } from "../api";
import { sessionHref } from "../routes";
import type { SessionDomain } from "../types";

/**
 * Starts a session and opens it. `starting` holds the key of the button that
 * started it (the topic code, or the domain), so only that one shows a spinner.
 */
export function useStartSession() {
  const router = useRouter();
  const [starting, setStarting] = useState<string | null>(null);
  const [error, setError] = useState("");

  async function start(domain: SessionDomain, topic?: string) {
    setStarting(topic ?? domain);
    setError("");
    try {
      const session = await startSession(domain, topic);
      router.push(sessionHref(session.sessionId));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "The session could not start.",
      );
      setStarting(null);
    }
  }

  return { start, starting, error };
}
