"use client";

import { cn } from "@/lib/utils";

import { useAudioLevels } from "../hooks/use-audio-levels";

const BAR_COUNT = 25;
const CENTER = Math.floor(BAR_COUNT / 2);
/** Bars mirror around the centre, so low (loudest) voice frequencies sit in the middle. */
const BAND_COUNT = CENTER + 1;

type VoiceWaveformProps = {
  /** Whoever is talking right now: the interviewer or the candidate's mic. */
  track: MediaStreamTrack | null;
  className?: string;
};

/** Live frequency bars for the active voice. Flat when there is no audio. */
export function VoiceWaveform({ track, className }: VoiceWaveformProps) {
  const ref = useAudioLevels<HTMLDivElement>(track, {
    bands: BAND_COUNT,
    gain: 3,
  });

  return (
    <div
      ref={ref}
      aria-hidden
      className={cn(
        "flex h-12 w-full max-w-[550px] items-center justify-between rounded-md bg-accent px-4 sm:h-14 sm:px-6",
        className,
      )}
    >
      {Array.from({ length: BAR_COUNT }, (_, index) => (
        <span
          key={index}
          className="h-9 w-[3px] rounded-full bg-primary transition-transform duration-75 ease-out will-change-transform motion-reduce:transform-none! sm:h-11 sm:w-[5px]"
          style={{
            transform: `scaleY(calc(0.18 + var(--band-${Math.abs(index - CENTER)}, 0) * 0.82))`,
          }}
        />
      ))}
    </div>
  );
}
