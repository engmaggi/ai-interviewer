"use client";

import { useState } from "react";

import { CodeIdeLazy } from "@/features/code-ide/components/code-ide-lazy";
import {
  PLAYGROUND_ITEMS,
  PLAYGROUND_QUESTION,
} from "@/features/code-ide/lib/playground-fixture";
import { VoiceInterviewPanel } from "@/features/voice-interview/components/voice-interview-panel";
import type { VoiceInterviewContext } from "@/features/voice-interview/types";

/** Local Sandpack playground for COD-04, then a spoken follow-up with the voice agent. */
export default function AssessmentsPlaygroundPage() {
  const [voiceSession, setVoiceSession] = useState<{
    key: number;
    interview: VoiceInterviewContext;
  } | null>(null);

  return (
    <div className="flex flex-col gap-8">
      <CodeIdeLazy
        question={PLAYGROUND_QUESTION}
        previewProps={{ items: PLAYGROUND_ITEMS }}
        onSubmit={(files) => {
          setVoiceSession((current) => ({
            key: (current?.key ?? 0) + 1,
            interview: {
              questionId: PLAYGROUND_QUESTION.questionId,
              questionTitle: PLAYGROUND_QUESTION.title,
              questionPrompt: PLAYGROUND_QUESTION.prompt,
              solution: files["/Solution.js"],
            },
          }));
        }}
      />

      {voiceSession ? (
        <VoiceInterviewPanel
          key={voiceSession.key}
          interview={voiceSession.interview}
          onClose={() => setVoiceSession(null)}
        />
      ) : null}
    </div>
  );
}
