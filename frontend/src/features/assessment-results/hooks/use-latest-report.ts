"use client";

import { useQuery } from "@tanstack/react-query";

import { fetchLatestReport } from "../api";

/** The latest graded interview report (the skill profile). 404 until one exists. */
export function useLatestReport() {
  const latest = useQuery({
    queryKey: ["assessment-report", "latest"],
    queryFn: fetchLatestReport,
    // Always refetch on visit: a just-graded interview changes it.
    staleTime: 0,
    retry: false,
  });

  return {
    report: latest.data ?? null,
    isLoading: latest.isFetching,
    error: latest.error,
    retry: () => void latest.refetch(),
  };
}
