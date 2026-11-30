import { Suspense } from "react";
import type { Metadata } from "next";
import { Loader2 } from "lucide-react";

import { VoiceInterviewScreen } from "@/features/voice-interview/components/voice-interview-screen";

export const metadata: Metadata = { title: "AI voice interview" };

type VoiceInterviewPageProps = { params: Promise<{ sessionId: string }> };

export default function VoiceInterviewPage({
  params,
}: VoiceInterviewPageProps) {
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
          <span className="sr-only">Loading your interview…</span>
        </div>
      }
    >
      {params.then(({ sessionId }) => (
        <VoiceInterviewScreen sessionId={decodeURIComponent(sessionId)} />
      ))}
    </Suspense>
  );
}
