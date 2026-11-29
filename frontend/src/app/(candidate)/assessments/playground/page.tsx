"use client";

import { useRouter } from "next/navigation";

import { CodeIdeLazy } from "@/features/code-ide/components/code-ide-lazy";
import {
  PLAYGROUND_ITEMS,
  PLAYGROUND_QUESTION,
} from "@/features/code-ide/lib/playground-fixture";
import {
  saveInterviewContext,
  VOICE_INTERVIEW_ROUTE,
} from "@/features/voice-interview/lib/interview-handoff";

/** Local Sandpack playground for COD-04. Submitting opens the AI voice interview. */
export default function AssessmentsPlaygroundPage() {
  const router = useRouter();

  return (
    <CodeIdeLazy
      question={PLAYGROUND_QUESTION}
      previewProps={{ items: PLAYGROUND_ITEMS }}
      onSubmit={(files) => {
        saveInterviewContext({
          questionId: PLAYGROUND_QUESTION.questionId,
          questionTitle: PLAYGROUND_QUESTION.title,
          questionPrompt: PLAYGROUND_QUESTION.prompt,
          solution: files["/Solution.js"],
        });
        router.push(VOICE_INTERVIEW_ROUTE);
      }}
    />
  );
}
