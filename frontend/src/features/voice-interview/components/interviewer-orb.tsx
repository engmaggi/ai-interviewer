"use client";

import { Sparkles } from "lucide-react";

import { cn } from "@/lib/utils";

import { useAudioLevels } from "../hooks/use-audio-levels";

type InterviewerOrbProps = {
  /** The interviewer's voice track. The orb grows and shrinks with its loudness. */
  track: MediaStreamTrack | null;
  /** Gentle pulse while the interviewer is thinking (no audio to follow). */
  thinking?: boolean;
  className?: string;
};

/** The AI interviewer's avatar. It reacts live to the interviewer's voice. */
export function InterviewerOrb({
  track,
  thinking = false,
  className,
}: InterviewerOrbProps) {
  const ref = useAudioLevels<HTMLDivElement>(track, { gain: 3 });

  return (
    <div
      ref={ref}
      aria-hidden
      className={cn(
        "relative flex size-[128px] items-center justify-center sm:size-[170px]",
        className,
      )}
    >
      <span
        className={cn(
          "absolute inset-0 rounded-full bg-primary-soft transition-transform duration-75 ease-out will-change-transform motion-reduce:transform-none!",
          thinking && "animate-pulse",
        )}
        style={{ transform: "scale(calc(0.82 + var(--level, 0) * 0.4))" }}
      />
      <span
        className="absolute inset-[18%] rounded-full bg-primary/15 transition-transform duration-75 ease-out will-change-transform motion-reduce:transform-none!"
        style={{ transform: "scale(calc(1 + var(--level, 0) * 0.28))" }}
      />
      <span
        className="relative flex size-[84px] items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/25 transition-transform duration-75 ease-out will-change-transform motion-reduce:transform-none! sm:size-[110px]"
        style={{ transform: "scale(calc(1 + var(--level, 0) * 0.1))" }}
      >
        <Sparkles className="size-7 sm:size-9" strokeWidth={1.75} />
      </span>
    </div>
  );
}
