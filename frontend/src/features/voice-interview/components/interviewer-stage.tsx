"use client";

import { RotateCcw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

import {
  getMicHint,
  getProgressLabel,
  getStatusDetail,
  isLiveStatus,
} from "../lib/status-copy";
import type {
  AgentPresence,
  FollowUpProgress,
  VoiceInterviewStatus,
} from "../types";
import { InterviewerOrb } from "./interviewer-orb";
import { MicToggleButton } from "./mic-toggle-button";
import { VoiceWaveform } from "./voice-waveform";

type InterviewerStageProps = {
  className?: string;
  questionTitle: string;
  status: VoiceInterviewStatus;
  progress: FollowUpProgress | null;
  agentPresence: AgentPresence;
  /** Connected, but the agent never joined in time. */
  joinTimedOut: boolean;
  interviewerText: string | null;
  errorMessage: string | null;
  isMicEnabled: boolean;
  agentAudioTrack: MediaStreamTrack | null;
  micAudioTrack: MediaStreamTrack | null;
  onToggleMute: () => void;
  onRetry: () => void;
};

/** Main interview card: heading, live interviewer orb, voice bars, and the mic control. */
export function InterviewerStage({
  className,
  questionTitle,
  status,
  progress,
  agentPresence,
  joinTimedOut,
  interviewerText,
  errorMessage,
  isMicEnabled,
  agentAudioTrack,
  micAudioTrack,
  onToggleMute,
  onRetry,
}: InterviewerStageProps) {
  // The bars follow whoever is talking: the interviewer, or the candidate's mic.
  const waveformTrack =
    status === "speaking"
      ? agentAudioTrack
      : isMicEnabled
        ? micAudioTrack
        : null;

  return (
    <Card
      padding="none"
      className={cn("gap-0 p-4 sm:p-6 lg:px-8 lg:py-7", className)}
    >
      <p className="text-label-sm text-primary uppercase">
        {getProgressLabel(progress)}
      </p>
      <h3 className="mt-4 text-heading-md text-foreground">
        Let&apos;s unpack your {questionTitle} solution
      </h3>
      <p className="mt-2 text-body-md text-muted-foreground">
        I&apos;ll ask a few focused questions about your implementation,
        trade-offs, and edge cases.
      </p>

      <div className="mt-8 flex flex-col items-center text-center sm:mt-12">
        <InterviewerOrb
          track={agentAudioTrack}
          thinking={status === "processing"}
        />

        <p className="mt-5 text-label-sm text-foreground uppercase">
          Orbit AI interviewer
        </p>
        <p
          className="mt-2 text-body-sm text-muted-foreground"
          aria-live="polite"
        >
          {getStatusDetail(status, agentPresence, joinTimedOut)}
        </p>

        {interviewerText ? (
          <p className="mt-4 max-w-xl text-body-md text-foreground">
            {interviewerText}
          </p>
        ) : null}

        <VoiceWaveform track={waveformTrack} className="mt-6 sm:mt-8" />

        <div className="mt-6 sm:mt-8">
          {status === "error" ? (
            <Button
              type="button"
              onClick={onRetry}
              leadingIcon={<RotateCcw />}
              className="w-full sm:w-auto"
            >
              Retry connection
            </Button>
          ) : (
            <MicToggleButton
              isMicEnabled={isMicEnabled}
              disabled={!isLiveStatus(status)}
              onToggle={onToggleMute}
            />
          )}
        </div>

        <p className="mt-5 text-body-sm text-muted-foreground">
          {getMicHint(status)}
        </p>

        {errorMessage ? (
          <p className="mt-3 text-body-sm text-destructive" role="alert">
            {errorMessage}
          </p>
        ) : null}
      </div>
    </Card>
  );
}
