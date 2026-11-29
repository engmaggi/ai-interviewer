"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ConnectionState,
  Room,
  RoomEvent,
  Track,
  type RemoteTrack,
} from "livekit-client";

import { fetchLiveKitToken } from "../lib/fetch-livekit-token";
import type { VoiceInterviewStatus } from "../types";

type UseLiveKitRoomOptions = {
  enabled: boolean;
  roomName?: string;
  participantName?: string;
};

export function useLiveKitRoom({
  enabled,
  roomName,
  participantName,
}: UseLiveKitRoomOptions) {
  const roomRef = useRef<Room | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const micEnabledRef = useRef(false);

  const [status, setStatus] = useState<VoiceInterviewStatus>("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isMicEnabled, setIsMicEnabled] = useState(false);
  const [roomLabel, setRoomLabel] = useState<string | null>(null);

  const cleanup = useCallback(async () => {
    const room = roomRef.current;
    roomRef.current = null;

    if (audioElRef.current) {
      audioElRef.current.srcObject = null;
      audioElRef.current.remove();
      audioElRef.current = null;
    }

    if (room) {
      room.removeAllListeners();
      await room.disconnect();
    }
  }, []);

  const connect = useCallback(async () => {
    setErrorMessage(null);
    setStatus("connecting");

    try {
      await cleanup();

      const token = await fetchLiveKitToken({ roomName, participantName });
      const room = new Room({
        adaptiveStream: true,
        dynacast: true,
      });
      roomRef.current = room;
      setRoomLabel(token.roomName);

      const attachRemoteAudio = (track: RemoteTrack) => {
        if (track.kind !== Track.Kind.Audio) return;

        let audioEl = audioElRef.current;
        if (!audioEl) {
          audioEl = document.createElement("audio");
          audioEl.autoplay = true;
          audioElRef.current = audioEl;
          document.body.appendChild(audioEl);
        }

        track.attach(audioEl);
        setStatus((current) =>
          current === "muted" || current === "completed" ? current : "speaking",
        );
      };

      room.on(RoomEvent.TrackSubscribed, (track) => {
        attachRemoteAudio(track);
      });

      room.on(RoomEvent.TrackUnsubscribed, (track) => {
        track.detach();
        if (track.kind === Track.Kind.Audio) {
          setStatus((current) => {
            if (current === "muted" || current === "completed") return current;
            return micEnabledRef.current ? "listening" : "connecting";
          });
        }
      });

      room.on(RoomEvent.ConnectionStateChanged, (state) => {
        if (state === ConnectionState.Connected) {
          setStatus((current) => (current === "muted" ? "muted" : "listening"));
        }
        if (state === ConnectionState.Disconnected) {
          setStatus((current) =>
            current === "completed" || current === "error" ? current : "idle",
          );
        }
      });

      room.on(RoomEvent.Disconnected, () => {
        micEnabledRef.current = false;
        setIsMicEnabled(false);
      });

      await room.connect(token.serverUrl, token.participantToken);
      await room.localParticipant.setMicrophoneEnabled(true);
      micEnabledRef.current = true;
      setIsMicEnabled(true);
      setStatus("listening");
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Could not join the voice room.";
      setErrorMessage(message);
      setStatus("error");
      await cleanup();
    }
  }, [cleanup, participantName, roomName]);

  const toggleMute = useCallback(async () => {
    const room = roomRef.current;
    if (!room || room.state !== ConnectionState.Connected) return;

    const nextEnabled = !micEnabledRef.current;
    await room.localParticipant.setMicrophoneEnabled(nextEnabled);
    micEnabledRef.current = nextEnabled;
    setIsMicEnabled(nextEnabled);
    setStatus(nextEnabled ? "listening" : "muted");
  }, []);

  const endSession = useCallback(async () => {
    await cleanup();
    micEnabledRef.current = false;
    setIsMicEnabled(false);
    setStatus("completed");
  }, [cleanup]);

  const retry = useCallback(() => {
    void connect();
  }, [connect]);

  useEffect(() => {
    if (!enabled) return;
    void connect();

    return () => {
      void cleanup();
    };
  }, [cleanup, connect, enabled]);

  return {
    status,
    errorMessage,
    isMicEnabled,
    roomLabel,
    toggleMute,
    endSession,
    retry,
  };
}
