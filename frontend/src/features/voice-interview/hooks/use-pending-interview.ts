"use client";

import { useMemo, useSyncExternalStore } from "react";

import {
  parseInterviewContext,
  readStoredInterviewContext,
} from "../lib/interview-handoff";

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
}

/**
 * The submitted solution waiting for its voice interview.
 * `ready` is false during server render / hydration, before storage can be read.
 */
export function usePendingInterview() {
  const raw = useSyncExternalStore(
    subscribe,
    readStoredInterviewContext,
    () => undefined,
  );
  const interview = useMemo(
    () => (raw === undefined ? null : parseInterviewContext(raw)),
    [raw],
  );

  return { ready: raw !== undefined, interview };
}
