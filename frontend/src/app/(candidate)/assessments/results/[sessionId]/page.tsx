import { Suspense } from "react";
import type { Metadata } from "next";
import { Loader2 } from "lucide-react";

import { ResultsScreen } from "@/features/assessment-results/components/results-screen";
import { requireUser } from "@/features/auth/server/session";

export const metadata: Metadata = { title: "Assessment results" };

type AssessmentResultsPageProps = {
  params: Promise<{ sessionId: string }>;
};

async function Results({ params }: AssessmentResultsPageProps) {
  const [{ sessionId }, user] = await Promise.all([params, requireUser()]);
  return (
    <ResultsScreen
      sessionId={decodeURIComponent(sessionId)}
      target={user.targetSeniority}
    />
  );
}

export default function AssessmentResultsPage(
  props: AssessmentResultsPageProps,
) {
  return (
    // With Cache Components, a param without generateStaticParams is runtime
    // data, so it is read inside Suspense.
    <Suspense
      fallback={
        <div
          className="flex justify-center py-16 text-muted-foreground"
          role="status"
        >
          <Loader2 className="size-5 animate-spin" aria-hidden />
          <span className="sr-only">Loading your results…</span>
        </div>
      }
    >
      <Results {...props} />
    </Suspense>
  );
}
