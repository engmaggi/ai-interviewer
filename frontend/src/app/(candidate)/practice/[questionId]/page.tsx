import { Suspense } from "react";
import type { Metadata } from "next";
import { Loader2 } from "lucide-react";

import { PracticeWorkspace } from "@/features/practice/components/practice-workspace";

export const metadata: Metadata = { title: "Practice" };

type PracticeQuestionPageProps = {
  params: Promise<{ questionId: string }>;
};

export default function PracticeQuestionPage({
  params,
}: PracticeQuestionPageProps) {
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
          <span className="sr-only">Loading practice question…</span>
        </div>
      }
    >
      {params.then(({ questionId }) => (
        <PracticeWorkspace questionId={decodeURIComponent(questionId)} />
      ))}
    </Suspense>
  );
}
