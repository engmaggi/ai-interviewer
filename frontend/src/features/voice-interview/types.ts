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

/** What the Python voice agent needs to know, sent in the LiveKit token metadata. */
export type VoiceInterviewContext = {
  questionId: string;
  questionTitle: string;
  questionPrompt: string;
  /** The candidate's submitted code, if any. */
  solution?: string;
  /** Follow-up from the code review; the interviewer asks it first. */
  firstQuestion?: string;
  /** Competency the question measures (e.g. "React"); used for grading. */
  competency?: string;
  /** Automated review of the submitted code, carried to the results page. */
  codeReview?: { score: number; feedback: string };
};

/** One answered follow-up, as the voice agent publishes it. */
export type InterviewAnswer = {
  question: string;
  answer: string;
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
