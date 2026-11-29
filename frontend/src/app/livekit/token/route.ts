import { AccessToken } from "livekit-server-sdk";
import { NextResponse } from "next/server";

export const runtime = "nodejs";

type TokenRequestBody = {
  roomName?: string;
  participantName?: string;
};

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
    body.participantName?.trim() || `candidate-${crypto.randomUUID().slice(0, 8)}`;

  const token = new AccessToken(apiKey, apiSecret, {
    identity: participantName,
    name: participantName,
    ttl: "15m",
  });

  token.addGrant({
    room: roomName,
    roomJoin: true,
    canPublish: true,
    canSubscribe: true,
    canPublishData: true,
  });

  const participantToken = await token.toJwt();

  return NextResponse.json({
    serverUrl,
    participantToken,
    roomName,
    participantName,
  });
}
