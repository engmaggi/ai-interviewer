import type { Metadata } from "next";

import { ResultsScreen } from "@/features/assessment-results/components/results-screen";
import { requireUser } from "@/features/auth/server/session";

export const metadata: Metadata = { title: "Assessment results" };

export default async function AssessmentResultsPage() {
  const user = await requireUser();
  return <ResultsScreen target={user.targetSeniority} />;
}
