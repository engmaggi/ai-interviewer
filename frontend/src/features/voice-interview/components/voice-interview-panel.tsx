"use client";

import { useState } from "react";
import { Mic, MicOff, PhoneOff, RotateCcw } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";

import { useLiveKitRoom } from "../hooks/use-livekit-room";
import type { AudioDeviceKind } from "../lib/audio-device-storage";
import type { VoiceInterviewContext, VoiceInterviewStatus } from "../types";

export type VoiceInterviewPanelProps = {
  /** Question and submitted code, passed to the voice agent. */
  interview: VoiceInterviewContext;
  onClose?: () => void;
};

const STATUS_LABEL: Record<VoiceInterviewStatus, string> = {
  idle: "Idle",
  connecting: "Connecting",
  listening: "Listening",
  speaking: "Interviewer speaking",
  muted: "Mic muted",
  processing: "Thinking",
  completed: "Completed",
  error: "Error",
};

function DeviceSelect({
  kind,
  label,
  devices,
  value,
  onChange,
}: {
  kind: AudioDeviceKind;
  label: string;
  devices: MediaDeviceInfo[];
  value?: string;
  onChange: (kind: AudioDeviceKind, deviceId: string) => Promise<void>;
}) {
  const id = `voice-${kind}`;
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Select
        id={id}
        value={value}
        onChange={(event) => void onChange(kind, event.target.value)}
      >
        {devices.map((device, index) => (
          <option key={device.deviceId || index} value={device.deviceId}>
            {device.label || `${label} ${index + 1}`}
          </option>
        ))}
      </Select>
    </div>
  );
}

export function VoiceInterviewPanel({ interview, onClose }: VoiceInterviewPanelProps) {
  // A fresh room per session, so a new agent is dispatched every time.
  const [roomName] = useState(
    () => `orbit-${interview.questionId}-${crypto.randomUUID().slice(0, 8)}`,
  );
  const {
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
  } = useLiveKitRoom({
    enabled: true,
    roomName,
    participantName: `candidate-${interview.questionId}`,
    interview,
  });

  async function handleEnd() {
    await endSession();
    onClose?.();
  }

  const progressLabel = progress
    ? progress.isComplete
      ? "All follow-ups answered"
      : `Follow-up ${progress.turnIndex} of ${progress.totalTurns}`
    : null;

  return (
    <section className="flex flex-col gap-4 rounded-control border border-border bg-card p-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <p className="text-body-sm font-semibold text-foreground">
            Voice follow-up
          </p>
          <p className="text-body-sm text-muted-foreground">
            {progressLabel ?? "Waiting for the interviewer"}
            {roomLabel ? ` · Room ${roomLabel}` : null}
          </p>
        </div>
        <Badge
          status={
            status === "error"
              ? "error"
              : status === "completed"
                ? "success"
                : status === "connecting"
                  ? "warning"
                  : "brand"
          }
        >
          {STATUS_LABEL[status]}
        </Badge>
      </header>

      <aside className="rounded-control border border-border bg-background px-4 py-3">
        <p className="text-body-sm font-semibold text-foreground">
          Interviewer
        </p>
        <p className="mt-2 text-body-md text-muted-foreground">
          {interviewerText ??
            (agentConnected
              ? "The interviewer is about to ask the first question..."
              : status === "connecting" || status === "error"
                ? "Connecting to the voice room..."
                : "Waiting for the interviewer to join. Make sure the voice agent is running (agent/README.md).")}
        </p>
        {progress?.isComplete ? (
          <p className="mt-3 text-body-sm text-muted-foreground">
            That&apos;s the end of the follow-ups. You can end the session.
          </p>
        ) : null}
      </aside>

      {devices.audioinput.length > 0 && status !== "completed" ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <DeviceSelect
            kind="audioinput"
            label="Microphone"
            devices={devices.audioinput}
            value={activeDevices.audioinput}
            onChange={selectDevice}
          />
          {speakerSelectable && devices.audiooutput.length > 0 ? (
            <DeviceSelect
              kind="audiooutput"
              label="Speaker"
              devices={devices.audiooutput}
              value={activeDevices.audiooutput}
              onChange={selectDevice}
            />
          ) : null}
        </div>
      ) : null}

      {errorMessage ? (
        <p className="text-body-sm text-destructive" role="alert">
          {errorMessage}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        {status === "error" ? (
          <Button type="button" onClick={retry} leadingIcon={<RotateCcw />}>
            Retry connection
          </Button>
        ) : (
          <Button
            type="button"
            variant={isMicEnabled ? "outline" : "default"}
            onClick={() => void toggleMute()}
            disabled={
              status === "connecting" ||
              status === "idle" ||
              status === "completed"
            }
            leadingIcon={isMicEnabled ? <Mic /> : <MicOff />}
          >
            {isMicEnabled ? "Mute mic" : "Unmute mic"}
          </Button>
        )}

        <Button
          type="button"
          variant="destructive"
          onClick={() => void handleEnd()}
          leadingIcon={<PhoneOff />}
          disabled={status === "connecting"}
        >
          End voice session
        </Button>
      </div>
    </section>
  );
}
