"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ConnectionState,
  Room,
  RoomEvent,
  Track,
  type Participant,
  type RemoteTrack,
} from "livekit-client";

import {
  canChooseSpeaker,
  readSavedDevice,
  saveDevice,
  type AudioDeviceKind,
} from "../lib/audio-device-storage";
import { fetchLiveKitToken } from "../lib/fetch-livekit-token";
import type {
  FollowUpProgress,
  VoiceInterviewContext,
  VoiceInterviewStatus,
} from "../types";

type UseLiveKitRoomOptions = {
  enabled: boolean;
  roomName?: string;
  participantName?: string;
  /** Sent to the Python voice agent so it knows the question and the code. */
  interview?: VoiceInterviewContext;
};

/** Maps the agent's `lk.agent.state` attribute to the panel status. */
const AGENT_STATE_STATUS: Record<string, VoiceInterviewStatus> = {
  listening: "listening",
  thinking: "processing",
  speaking: "speaking",
};

function readProgress(attributes: Readonly<Record<string, string>>): FollowUpProgress | null {
  const turnIndex = Number(attributes["orbit.turn"]);
  const totalTurns = Number(attributes["orbit.total"]);
  if (!turnIndex || !totalTurns) return null;
  return { turnIndex, totalTurns, isComplete: attributes["orbit.done"] === "true" };
}

export function useLiveKitRoom({
  enabled,
  roomName,
  participantName,
  interview,
}: UseLiveKitRoomOptions) {
  const roomRef = useRef<Room | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const micEnabledRef = useRef(false);
  const interviewDoneRef = useRef(false);
  // Bumped on every connect and on unmount. An attempt that is no longer the
  // latest (React dev mode mounts effects twice) must not touch the newer room.
  const attemptRef = useRef(0);
  // Read through a ref so a new object each render does not reconnect the room.
  const interviewRef = useRef(interview);
  useEffect(() => {
    interviewRef.current = interview;
  }, [interview]);

  const [status, setStatus] = useState<VoiceInterviewStatus>("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isMicEnabled, setIsMicEnabled] = useState(false);
  const [roomLabel, setRoomLabel] = useState<string | null>(null);
  const [agentConnected, setAgentConnected] = useState(false);
  const [interviewerText, setInterviewerText] = useState<string | null>(null);
  const [progress, setProgress] = useState<FollowUpProgress | null>(null);
  const [devices, setDevices] = useState<Record<AudioDeviceKind, MediaDeviceInfo[]>>({
    audioinput: [],
    audiooutput: [],
  });
  const [activeDevices, setActiveDevices] = useState<Partial<Record<AudioDeviceKind, string>>>({});
  const [speakerSelectable, setSpeakerSelectable] = useState(false);

  /** Lists mics and speakers. Labels are only filled in once mic permission is granted. */
  const refreshDevices = useCallback(async (room: Room) => {
    const [audioinput, audiooutput] = await Promise.all([
      Room.getLocalDevices("audioinput", false),
      Room.getLocalDevices("audiooutput", false),
    ]);
    setDevices({ audioinput, audiooutput });
    setActiveDevices({
      audioinput: room.getActiveDevice("audioinput") ?? readSavedDevice("audioinput") ?? "default",
      audiooutput: room.getActiveDevice("audiooutput") ?? readSavedDevice("audiooutput") ?? "default",
    });
  }, []);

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
      room.unregisterTextStreamHandler("lk.transcription");
      await room.disconnect();
    }
  }, []);

  const connect = useCallback(async () => {
    const attempt = ++attemptRef.current;
    const isStale = () => attempt !== attemptRef.current;
    let room: Room | null = null;

    setErrorMessage(null);
    setStatus("connecting");
    setAgentConnected(false);
    setInterviewerText(null);
    setProgress(null);
    interviewDoneRef.current = false;

    try {
      await cleanup();

      const token = await fetchLiveKitToken({
        roomName,
        participantName,
        interview: interviewRef.current,
      });
      if (isStale()) return;

      const savedSpeaker = readSavedDevice("audiooutput");
      room = new Room({
        adaptiveStream: true,
        dynacast: true,
        // Start on the devices the candidate picked last time (e.g. the laptop mic
        // instead of a Bluetooth headset, which drops into low-quality call mode).
        audioCaptureDefaults: { deviceId: readSavedDevice("audioinput") },
        audioOutput: savedSpeaker ? { deviceId: savedSpeaker } : undefined,
      });
      const currentRoom = room;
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
          const speaker = currentRoom.getActiveDevice("audiooutput") ?? savedSpeaker;
          if (speaker && canChooseSpeaker()) void audioEl.setSinkId(speaker).catch(() => {});
        }

        track.attach(audioEl);
      };

      const applyAgentAttributes = (participant: Participant) => {
        if (!participant.isAgent) return;
        setAgentConnected(true);

        const next = readProgress(participant.attributes);
        if (next) {
          interviewDoneRef.current = next.isComplete;
          setProgress(next);
        }

        const agentStatus = AGENT_STATE_STATUS[participant.attributes["lk.agent.state"] ?? ""];
        if (agentStatus) {
          setStatus((current) => {
            if (current === "completed" || current === "error") return current;
            // Keep showing "muted" while the candidate's mic is off and the agent waits.
            if (current === "muted" && agentStatus === "listening") return current;
            return agentStatus;
          });
        }
      };

      room.on(RoomEvent.TrackSubscribed, (track) => {
        attachRemoteAudio(track);
      });

      room.on(RoomEvent.TrackUnsubscribed, (track) => {
        track.detach();
      });

      room.on(RoomEvent.ParticipantConnected, applyAgentAttributes);
      room.on(RoomEvent.ParticipantAttributesChanged, (_changed, participant) => {
        applyAgentAttributes(participant);
      });
      room.on(RoomEvent.ParticipantDisconnected, (participant) => {
        if (!participant.isAgent) return;
        setAgentConnected(false);
        // The agent leaves the room after its goodbye.
        if (interviewDoneRef.current) setStatus("completed");
      });

      // The agent streams what it says as text, so the question is also shown on screen.
      room.registerTextStreamHandler("lk.transcription", async (reader, info) => {
        if (info.identity === currentRoom.localParticipant.identity) return;
        let text = "";
        for await (const chunk of reader) {
          text += chunk;
          // Skip empty segments so the last question stays on screen.
          if (text.trim()) setInterviewerText(text.trim());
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
      if (isStale()) {
        room.removeAllListeners();
        await room.disconnect();
        return;
      }
      await room.localParticipant.setMicrophoneEnabled(true);
      micEnabledRef.current = true;
      setIsMicEnabled(true);
      setStatus("listening");
      room.remoteParticipants.forEach(applyAgentAttributes);

      // Mic permission is granted now, so device names are available.
      setSpeakerSelectable(canChooseSpeaker());
      room.on(RoomEvent.MediaDevicesChanged, () => {
        void refreshDevices(currentRoom).catch(() => {});
      });
      await refreshDevices(room).catch(() => {});
    } catch (error) {
      if (isStale()) {
        // An older attempt was cancelled; leave the current room alone.
        room?.removeAllListeners();
        void room?.disconnect();
        return;
      }
      const message =
        error instanceof Error
          ? error.message
          : "Could not join the voice room.";
      setErrorMessage(message);
      setStatus("error");
      await cleanup();
    }
  }, [cleanup, participantName, refreshDevices, roomName]);

  /** Switches the mic or speaker mid-session and remembers the choice. */
  const selectDevice = useCallback(async (kind: AudioDeviceKind, deviceId: string) => {
    const room = roomRef.current;
    if (!room) return;
    try {
      await room.switchActiveDevice(kind, deviceId);
      if (kind === "audiooutput" && audioElRef.current && canChooseSpeaker()) {
        await audioElRef.current.setSinkId(deviceId);
      }
      saveDevice(kind, deviceId);
      setActiveDevices((current) => ({ ...current, [kind]: deviceId }));
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Could not switch to that device.",
      );
    }
  }, []);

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
      attemptRef.current += 1;
      void cleanup();
    };
  }, [cleanup, connect, enabled]);

  return {
    status,
    errorMessage,
    isMicEnabled,
    roomLabel,
    agentConnected,
    interviewerText,
    progress,
    devices,
    activeDevices,
    speakerSelectable,
    selectDevice,
    toggleMute,
    endSession,
    retry,
  };
}
