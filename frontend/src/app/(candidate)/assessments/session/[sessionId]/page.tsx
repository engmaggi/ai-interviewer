import { Suspense } from "react";
import type { Metadata } from "next";
import { Loader2 } from "lucide-react";

import { SessionRunner } from "@/features/assessment-session/components/session-runner";

export const metadata: Metadata = { title: "Assessment session" };

type SessionPageProps = { params: Promise<{ sessionId: string }> };

export default function SessionPage({ params }: SessionPageProps) {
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
          <span className="sr-only">Loading your session…</span>
        </div>
      }
    >
      {params.then(({ sessionId }) => (
        <SessionRunner sessionId={decodeURIComponent(sessionId)} />
      ))}
    </Suspense>
  );
}
