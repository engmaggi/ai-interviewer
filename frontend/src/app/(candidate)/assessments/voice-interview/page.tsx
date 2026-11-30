import { redirect } from "next/navigation";

import { ASSESSMENTS_ROUTE } from "@/features/assessments/routes";

/** The interview now belongs to a session (/assessments/voice-interview/[sessionId]). */
export default function VoiceInterviewIndex() {
  redirect(ASSESSMENTS_ROUTE);
}
