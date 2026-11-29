"use client";

import { useState } from "react";

import { CodeIdeLazy } from "@/features/code-ide/components/code-ide-lazy";
import {
  PLAYGROUND_ITEMS,
  PLAYGROUND_QUESTION,
} from "@/features/code-ide/lib/playground-fixture";
import { VoiceInterviewPanel } from "@/features/voice-interview/components/voice-interview-panel";

/** Local Sandpack playground for COD-04, then mock voice follow-up via LiveKit. */
export default function AssessmentsPlaygroundPage() {
  const [voiceSessionKey, setVoiceSessionKey] = useState<number | null>(null);

  return (
    <div className="flex flex-col gap-8">
      <CodeIdeLazy
        question={PLAYGROUND_QUESTION}
        previewProps={{ items: PLAYGROUND_ITEMS }}
        onSubmit={(files) => {
          console.info("[playground submit]", files["/Solution.js"]);
          setVoiceSessionKey((key) => (key ?? 0) + 1);
        }}
      />

      {voiceSessionKey != null ? (
        <VoiceInterviewPanel
          key={voiceSessionKey}
          codingQuestionId={PLAYGROUND_QUESTION.questionId}
          onClose={() => setVoiceSessionKey(null)}
        />
      ) : null}
    </div>
  );
}
