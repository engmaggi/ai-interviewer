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
  AgentPresence,
  InterviewAnswer,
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

function readProgress(
  attributes: Readonly<Record<string, string>>,
): FollowUpProgress | null {
  const turnIndex = Number(attributes["orbit.turn"]);
  const totalTurns = Number(attributes["orbit.total"]);
  if (!turnIndex || !totalTurns) return null;
  return {
    turnIndex,
    totalTurns,
    isComplete: attributes["orbit.done"] === "true",
  };
}

/** Text-stream topic of the agent's transcript (TRANSCRIPT_TOPIC in agent/agent.py). */
const TRANSCRIPT_TOPIC = "orbit.transcript";

function parseTranscript(raw: string): InterviewAnswer[] | null {
  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) return null;
    return value.filter(
      (turn): turn is InterviewAnswer =>
        typeof turn?.question === "string" && typeof turn?.answer === "string",
    );
  } catch {
    return null;
  }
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
  const turnRef = useRef(0);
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
  const [agentPresence, setAgentPresence] = useState<AgentPresence>("waiting");
  const [interviewerText, setInterviewerText] = useState<string | null>(null);
  const [progress, setProgress] = useState<FollowUpProgress | null>(null);
  const [devices, setDevices] = useState<
    Record<AudioDeviceKind, MediaDeviceInfo[]>
  >({
    audioinput: [],
    audiooutput: [],
  });
  const [activeDevices, setActiveDevices] = useState<
    Partial<Record<AudioDeviceKind, string>>
  >({});
  const [speakerSelectable, setSpeakerSelectable] = useState(false);
  /** Raw audio tracks, for the voice visualizers. */
  const [agentAudioTrack, setAgentAudioTrack] =
    useState<MediaStreamTrack | null>(null);
  const [micAudioTrack, setMicAudioTrack] = useState<MediaStreamTrack | null>(
    null,
  );
  /** The interviewer's latest question text for each follow-up turn. */
  const [questionsByTurn, setQuestionsByTurn] = useState<
    Record<number, string>
  >({});
  /** Answered follow-ups, for grading. Kept even if the interview ends early. */
  const [transcript, setTranscript] = useState<InterviewAnswer[]>([]);

  /** LiveKit swaps the underlying track on device switch, so re-read it after changes. */
  const syncMicTrack = useCallback((room: Room) => {
    const track = room.localParticipant.getTrackPublication(
      Track.Source.Microphone,
    )?.track;
    setMicAudioTrack(track?.mediaStreamTrack ?? null);
  }, []);

  /** Lists mics and speakers. Labels are only filled in once mic permission is granted. */
  const refreshDevices = useCallback(async (room: Room) => {
    const [audioinput, audiooutput] = await Promise.all([
      Room.getLocalDevices("audioinput", false),
      Room.getLocalDevices("audiooutput", false),
    ]);
    setDevices({ audioinput, audiooutput });
    setActiveDevices({
      audioinput:
        room.getActiveDevice("audioinput") ??
        readSavedDevice("audioinput") ??
        "default",
      audiooutput:
        room.getActiveDevice("audiooutput") ??
        readSavedDevice("audiooutput") ??
        "default",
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

    setAgentAudioTrack(null);
    setMicAudioTrack(null);

    if (room) {
      room.removeAllListeners();
      room.unregisterTextStreamHandler("lk.transcription");
      room.unregisterTextStreamHandler(TRANSCRIPT_TOPIC);
      await room.disconnect();
    }
  }, []);

  const connect = useCallback(async () => {
    const attempt = ++attemptRef.current;
    const isStale = () => attempt !== attemptRef.current;
    let room: Room | null = null;

    setErrorMessage(null);
    setStatus("connecting");
    setAgentPresence("waiting");
    setInterviewerText(null);
    setProgress(null);
    setQuestionsByTurn({});
    setTranscript([]);
    interviewDoneRef.current = false;
    turnRef.current = 0;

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
          const speaker =
            currentRoom.getActiveDevice("audiooutput") ?? savedSpeaker;
          if (speaker && canChooseSpeaker())
            void audioEl.setSinkId(speaker).catch(() => {});
        }

        track.attach(audioEl);
        setAgentAudioTrack(track.mediaStreamTrack);
      };

      const applyAgentAttributes = (participant: Participant) => {
        if (!participant.isAgent) return;
        setAgentPresence("present");

        const next = readProgress(participant.attributes);
        if (next) {
          interviewDoneRef.current = next.isComplete;
          turnRef.current = next.turnIndex;
          setProgress(next);
        }

        const agentStatus =
          AGENT_STATE_STATUS[participant.attributes["lk.agent.state"] ?? ""];
        if (agentStatus) {
          setStatus((current) => {
            if (current === "completed" || current === "error") return current;
            // Keep showing "muted" while the candidate's mic is off and the agent waits.
            if (current === "muted" && agentStatus === "listening")
              return current;
            return agentStatus;
          });
        }
      };

      room.on(RoomEvent.TrackSubscribed, (track) => {
        attachRemoteAudio(track);
      });

      room.on(RoomEvent.TrackUnsubscribed, (track) => {
        track.detach();
        if (track.kind === Track.Kind.Audio) setAgentAudioTrack(null);
      });

      room.on(RoomEvent.ParticipantConnected, applyAgentAttributes);
      room.on(
        RoomEvent.ParticipantAttributesChanged,
        (_changed, participant) => {
          applyAgentAttributes(participant);
        },
      );
      room.on(RoomEvent.ParticipantDisconnected, (participant) => {
        if (!participant.isAgent) return;
        // The agent leaves the room after its goodbye; any other exit is unexpected.
        if (interviewDoneRef.current) {
          setAgentPresence("waiting");
          setStatus("completed");
        } else {
          setAgentPresence("left");
        }
      });

      // After each answer the agent sends every {question, answer} so far.
      room.registerTextStreamHandler(TRANSCRIPT_TOPIC, async (reader) => {
        const next = parseTranscript(await reader.readAll());
        if (next) setTranscript(next);
      });

      // The agent streams what it says as text, so the question is also shown on screen.
      room.registerTextStreamHandler(
        "lk.transcription",
        async (reader, info) => {
          if (info.identity === currentRoom.localParticipant.identity) return;
          let text = "";
          for await (const chunk of reader) {
            text += chunk;
            // Skip empty segments so the last question stays on screen.
            if (!text.trim()) continue;
            const spoken = text.trim();
            setInterviewerText(spoken);
            const turn = turnRef.current;
            if (turn > 0 && !interviewDoneRef.current) {
              setQuestionsByTurn((current) => ({ ...current, [turn]: spoken }));
            }
          }
        },
      );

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
      syncMicTrack(room);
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
  }, [cleanup, participantName, refreshDevices, roomName, syncMicTrack]);

  /** Switches the mic or speaker mid-session and remembers the choice. */
  const selectDevice = useCallback(
    async (kind: AudioDeviceKind, deviceId: string) => {
      const room = roomRef.current;
      if (!room) return;
      try {
        await room.switchActiveDevice(kind, deviceId);
        if (
          kind === "audiooutput" &&
          audioElRef.current &&
          canChooseSpeaker()
        ) {
          await audioElRef.current.setSinkId(deviceId);
        }
        if (kind === "audioinput") syncMicTrack(room);
        saveDevice(kind, deviceId);
        setActiveDevices((current) => ({ ...current, [kind]: deviceId }));
      } catch (error) {
        setErrorMessage(
          error instanceof Error
            ? error.message
            : "Could not switch to that device.",
        );
      }
    },
    [syncMicTrack],
  );

  const toggleMute = useCallback(async () => {
    const room = roomRef.current;
    if (!room || room.state !== ConnectionState.Connected) return;

    const nextEnabled = !micEnabledRef.current;
    await room.localParticipant.setMicrophoneEnabled(nextEnabled);
    micEnabledRef.current = nextEnabled;
    setIsMicEnabled(nextEnabled);
    syncMicTrack(room);
    setStatus(nextEnabled ? "listening" : "muted");
  }, [syncMicTrack]);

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
    agentPresence,
    agentConnected: agentPresence === "present",
    interviewerText,
    progress,
    devices,
    activeDevices,
    speakerSelectable,
    agentAudioTrack,
    micAudioTrack,
    questionsByTurn,
    transcript,
    selectDevice,
    toggleMute,
    endSession,
    retry,
  };
}
