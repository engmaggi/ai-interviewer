/** UI states for the voice follow-up interview panel. */
export type VoiceInterviewStatus =
  | "idle"
  | "connecting"
  | "listening"
  | "speaking"
  | "muted"
  | "processing"
  | "completed"
  | "error";

/** Mock follow-up shaped like a future backend agent response. */
export type MockFollowUpQuestion = {
  questionId: string;
  prompt: string;
  turnIndex: number;
  totalTurns: number;
};

export type LiveKitTokenResponse = {
  serverUrl: string;
  participantToken: string;
  roomName: string;
  participantName: string;
};
