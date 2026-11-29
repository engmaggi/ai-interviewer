import type { Metadata } from "next";

import { VoiceInterviewScreen } from "@/features/voice-interview/components/voice-interview-screen";

export const metadata: Metadata = { title: "AI code interview" };

export default function VoiceInterviewPage() {
  return <VoiceInterviewScreen />;
}
