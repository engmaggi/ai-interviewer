import type { LiveKitTokenResponse, VoiceInterviewContext } from "../types";

export async function fetchLiveKitToken(input?: {
  roomName?: string;
  participantName?: string;
  interview?: VoiceInterviewContext;
}): Promise<LiveKitTokenResponse> {
  const response = await fetch("/livekit/token", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      roomName: input?.roomName,
      participantName: input?.participantName,
      interview: input?.interview,
    }),
  });

  const data = (await response.json()) as LiveKitTokenResponse & {
    error?: string;
  };

  if (!response.ok) {
    throw new Error(data.error ?? "Could not create a LiveKit token.");
  }

  return data;
}
