import {
  AccessToken,
  RoomAgentDispatch,
  RoomConfiguration,
} from "livekit-server-sdk";
import { NextResponse } from "next/server";

type TokenRequestBody = {
  roomName?: string;
  participantName?: string;
  /** Question + submitted code for the Python voice agent (see agent/agent.py). */
  interview?: {
    questionId?: string;
    questionTitle?: string;
    questionPrompt?: string;
    solution?: string;
    firstQuestion?: string;
    /** The attempt the agent stores the spoken answers on. */
    attemptId?: string;
  };
};

const clip = (value: unknown, max: number) =>
  typeof value === "string" ? value.slice(0, max) : undefined;

/**
 * Mints a short-lived LiveKit participant token.
 * Kept outside `/api/*` so Next rewrites to the Orbit backend do not intercept it.
 */
export async function POST(request: Request) {
  const apiKey = process.env.LIVEKIT_API_KEY;
  const apiSecret = process.env.LIVEKIT_API_SECRET;
  const serverUrl = process.env.LIVEKIT_URL;

  if (!apiKey || !apiSecret || !serverUrl) {
    return NextResponse.json(
      { error: "LiveKit is not configured on the server." },
      { status: 500 },
    );
  }

  let body: TokenRequestBody = {};
  try {
    body = (await request.json()) as TokenRequestBody;
  } catch {
    body = {};
  }

  const roomName =
    body.roomName?.trim() || `interview-${crypto.randomUUID().slice(0, 8)}`;
  const participantName =
    body.participantName?.trim() ||
    `candidate-${crypto.randomUUID().slice(0, 8)}`;

  const interview = body.interview ?? {};
  const metadata = JSON.stringify({
    questionId: clip(interview.questionId, 100),
    questionTitle: clip(interview.questionTitle, 500),
    questionPrompt: clip(interview.questionPrompt, 4000),
    solution: clip(interview.solution, 8000),
    firstQuestion: clip(interview.firstQuestion, 500),
    attemptId: clip(interview.attemptId, 64),
  });

  const token = new AccessToken(apiKey, apiSecret, {
    identity: participantName,
    name: participantName,
    metadata,
    ttl: "15m",
  });

  token.addGrant({
    room: roomName,
    roomJoin: true,
    canPublish: true,
    canSubscribe: true,
    canPublishData: true,
  });

  // Explicit dispatch: only the agent with this name joins. Production uses the
  // deployed "orbit-interviewer"; set LIVEKIT_AGENT_NAME=orbit-interviewer-dev in
  // .env.local to talk to a local `python agent.py dev` instead.
  token.roomConfig = new RoomConfiguration({
    agents: [
      new RoomAgentDispatch({
        agentName: process.env.LIVEKIT_AGENT_NAME || "orbit-interviewer",
      }),
    ],
  });

  const participantToken = await token.toJwt();

  return NextResponse.json({
    serverUrl,
    participantToken,
    roomName,
    participantName,
  });
}
