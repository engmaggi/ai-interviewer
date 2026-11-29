"use client";

import { useEffect, useState } from "react";

/** Counts seconds while `running` is true. Pausing keeps the count. */
export function useElapsedSeconds(running: boolean) {
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setSeconds((current) => current + 1), 1000);
    return () => clearInterval(id);
  }, [running]);

  return seconds;
}
