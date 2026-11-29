"use client";

import { useState } from "react";
import { ArrowRight, PhoneOff } from "lucide-react";

import { Button } from "@/components/ui/button";

import { useAgentJoinTimeout } from "../hooks/use-agent-join-timeout";
import { useElapsedSeconds } from "../hooks/use-elapsed-seconds";
import { useLiveKitRoom } from "../hooks/use-livekit-room";
import { isLiveStatus } from "../lib/status-copy";
import type { InterviewAnswer, VoiceInterviewContext } from "../types";
import { AgentStatusAlert } from "./agent-status-alert";
import { DiscussionCard } from "./discussion-card";
import { InterviewerStage } from "./interviewer-stage";
import { SessionDetailsCard } from "./session-details-card";

export type VoiceInterviewPanelProps = {
  /** Question and submitted code, passed to the voice agent. */
  interview: VoiceInterviewContext;
  /** Interview ended (finished or stopped early), with every answer given. */
  onFinish?: (transcript: InterviewAnswer[]) => void;
  /** Start over in a fresh room, so a new agent is dispatched. */
  onRestart?: () => void;
};

/** Figma "04 — AI Voice Interview": spoken follow-up on the submitted solution. */
export function VoiceInterviewPanel({
  interview,
  onFinish,
  onRestart,
}: VoiceInterviewPanelProps) {
  // A fresh room per session, so a new agent is dispatched every time.
  const [roomName] = useState(
    () => `orbit-${interview.questionId}-${crypto.randomUUID().slice(0, 8)}`,
  );
  const room = useLiveKitRoom({
    enabled: true,
    roomName,
    participantName: `candidate-${interview.questionId}`,
    interview,
  });
  const isLive = isLiveStatus(room.status);
  const elapsedSeconds = useElapsedSeconds(isLive);
  const joinTimedOut = useAgentJoinTimeout(
    isLive && room.agentPresence === "waiting",
  );
  const agentProblem =
    isLive && room.agentPresence === "left"
      ? "left"
      : joinTimedOut
        ? "missing"
        : null;

  // The agent said goodbye after the last follow-up.
  const isFinished = Boolean(room.progress?.isComplete);

  async function handleFinish() {
    const transcript = room.transcript;
    await room.endSession();
    onFinish?.(transcript);
  }

  return (
    <section
      aria-labelledby="voice-interview-title"
      className="flex flex-col gap-6"
    >
      <header className="flex flex-col gap-2">
        <h1
          id="voice-interview-title"
          className="text-heading-md text-foreground sm:text-heading-lg"
        >
          AI code interview
        </h1>
        <p className="text-body-md text-muted-foreground">
          Talk through the solution you just submitted. Your reasoning is part
          of the evidence.
        </p>
      </header>

      {agentProblem && onRestart ? (
        <AgentStatusAlert reason={agentProblem} onRestart={onRestart} />
      ) : null}

      {/* Figma "Orbit Responsive": mobile stacks (12px gaps) · tablet puts the stage
          beside the discussion card · desktop adds a 330px side column. */}
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_252px] sm:gap-5 lg:grid-cols-[minmax(0,1fr)_330px] lg:grid-rows-[auto_auto_1fr] lg:gap-x-7">
        <InterviewerStage
          className="lg:row-span-3"
          questionTitle={interview.questionTitle}
          status={room.status}
          progress={room.progress}
          agentPresence={room.agentPresence}
          joinTimedOut={joinTimedOut}
          interviewerText={room.interviewerText}
          errorMessage={room.errorMessage}
          isMicEnabled={room.isMicEnabled}
          agentAudioTrack={room.agentAudioTrack}
          micAudioTrack={room.micAudioTrack}
          onToggleMute={() => void room.toggleMute()}
          onRetry={room.retry}
        />
        <DiscussionCard
          questionTitle={interview.questionTitle}
          progress={room.progress}
          questionsByTurn={room.questionsByTurn}
        />

        <SessionDetailsCard
          className="sm:col-span-2 lg:col-span-1"
          elapsedSeconds={elapsedSeconds}
          showDevices={room.status !== "completed"}
          devices={room.devices}
          activeDevices={room.activeDevices}
          speakerSelectable={room.speakerSelectable}
          onSelectDevice={room.selectDevice}
        />

        {isFinished ? (
          <Button
            type="button"
            size="lg"
            onClick={() => void handleFinish()}
            className="w-full sm:col-span-2 lg:col-span-1 lg:self-start"
          >
            See your results
            <ArrowRight aria-hidden />
          </Button>
        ) : (
          <Button
            type="button"
            size="lg"
            onClick={() => void handleFinish()}
            disabled={room.status === "connecting"}
            leadingIcon={<PhoneOff />}
            className="w-full bg-destructive-soft text-destructive hover:bg-destructive/15 sm:col-span-2 lg:col-span-1 lg:self-start"
          >
            End interview
          </Button>
        )}
      </div>
    </section>
  );
}
