import type {
  AgentPresence,
  FollowUpProgress,
  VoiceInterviewStatus,
} from "../types";
import { padTwo } from "./format-duration";

const STATUS_DETAIL: Record<VoiceInterviewStatus, string> = {
  idle: "Waiting to start",
  connecting: "Connecting to the voice room…",
  listening: "Listening to your response",
  speaking: "Asking a question",
  muted: "Your mic is muted",
  processing: "Thinking about your answer…",
  completed: "Interview complete",
  error: "Connection lost",
};

const MIC_HINT: Partial<Record<VoiceInterviewStatus, string>> = {
  connecting: "Connecting your microphone…",
  muted: "Microphone off · Unmute when you are ready to answer",
  completed: "The interview has ended",
  error: "Retry to reconnect your microphone",
};

const DEFAULT_MIC_HINT =
  "Microphone on · You can mute or end the interview anytime";

/** The session is connected and talking (the mic can be toggled, the timer runs). */
export function isLiveStatus(status: VoiceInterviewStatus) {
  return !["idle", "connecting", "completed", "error"].includes(status);
}

/** Line under "Orbit AI interviewer". */
export function getStatusDetail(
  status: VoiceInterviewStatus,
  agentPresence: AgentPresence,
  joinTimedOut: boolean,
) {
  if (isLiveStatus(status)) {
    if (agentPresence === "left") return "The interviewer disconnected";
    if (joinTimedOut) return "Interviewer unavailable";
    if (agentPresence === "waiting")
      return "Waiting for the interviewer to join…";
  }
  return STATUS_DETAIL[status];
}

/** Hint under the mic button. */
export function getMicHint(status: VoiceInterviewStatus) {
  return MIC_HINT[status] ?? DEFAULT_MIC_HINT;
}

/** Eyebrow above the interview heading, e.g. "Follow-up · Question 01 of 03". */
export function getProgressLabel(progress: FollowUpProgress | null) {
  if (!progress) return "Follow-up · Voice interview";
  if (progress.isComplete) return "Follow-up · All questions answered";
  return `Follow-up · Question ${padTwo(progress.turnIndex)} of ${padTwo(progress.totalTurns)}`;
}
