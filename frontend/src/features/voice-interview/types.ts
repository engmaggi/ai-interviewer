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

/**
 * Whether the AI interviewer (the Python voice agent) is in the room.
 * `left` = it disconnected before the interview finished.
 */
export type AgentPresence = "waiting" | "present" | "left";

/** The session the voice interview is about. The agent loads its answers from the backend. */
export type VoiceInterviewContext = {
  sessionId: string;
  /** Titles of the session's questions, shown in "What we're discussing". */
  questionTitles: string[];
};

/** Follow-up progress the agent publishes as participant attributes. */
export type FollowUpProgress = {
  turnIndex: number;
  totalTurns: number;
  isComplete: boolean;
};

export type LiveKitTokenResponse = {
  serverUrl: string;
  participantToken: string;
  roomName: string;
  participantName: string;
};

/** Old single mock question. Unused now: delete together with `lib/mock-follow-up.ts`. */
export type MockFollowUpQuestion = {
  questionId: string;
  prompt: string;
  turnIndex: number;
  totalTurns: number;
};
