"use client";

import { useEffect, useRef } from "react";
import { Mic, MicOff, PhoneOff, RotateCcw } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

import { useLiveKitRoom } from "../hooks/use-livekit-room";
import { getMockFollowUpQuestion } from "../lib/mock-follow-up";
import type { VoiceInterviewStatus } from "../types";

export type VoiceInterviewPanelProps = {
  codingQuestionId: string;
  onClose?: () => void;
};

const STATUS_LABEL: Record<VoiceInterviewStatus, string> = {
  idle: "Idle",
  connecting: "Connecting",
  listening: "Listening",
  speaking: "Agent speaking",
  muted: "Mic muted",
  processing: "Processing",
  completed: "Completed",
  error: "Error",
};

export function VoiceInterviewPanel({
  codingQuestionId,
  onClose,
}: VoiceInterviewPanelProps) {
  const followUp = getMockFollowUpQuestion(codingQuestionId);
  const spokenRef = useRef(false);
  const {
    status,
    errorMessage,
    isMicEnabled,
    roomLabel,
    toggleMute,
    endSession,
    retry,
  } = useLiveKitRoom({
    enabled: true,
    roomName: `orbit-${codingQuestionId}`,
    participantName: `candidate-${codingQuestionId}`,
  });

  // Until the real LiveKit agent is wired, speak the mock follow-up via the browser.
  useEffect(() => {
    if (status !== "listening" || spokenRef.current) return;
    if (typeof window === "undefined" || !window.speechSynthesis) return;

    spokenRef.current = true;
    const utterance = new SpeechSynthesisUtterance(followUp.prompt);
    utterance.lang = "en-US";
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);

    return () => {
      window.speechSynthesis.cancel();
    };
  }, [followUp.prompt, status]);

  async function handleEnd() {
    window.speechSynthesis?.cancel();
    await endSession();
    onClose?.();
  }

  return (
    <section className="flex flex-col gap-4 rounded-control border border-border bg-card p-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <p className="text-body-sm font-semibold text-foreground">
            Voice follow-up
          </p>
          <p className="text-body-sm text-muted-foreground">
            Turn {followUp.turnIndex} of {followUp.totalTurns}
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
          Interviewer question
        </p>
        <p className="mt-2 text-body-md text-muted-foreground">
          {followUp.prompt}
        </p>
        <p className="mt-3 text-body-sm text-muted-foreground">
          Mock response shape from the backend agent (real agent lives on
          another branch). LiveKit handles mic + room audio.
        </p>
      </aside>

      {status === "error" && errorMessage ? (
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
