"use client";

import { Mic, MicOff } from "lucide-react";

import { cn } from "@/lib/utils";

type MicToggleButtonProps = {
  isMicEnabled: boolean;
  disabled?: boolean;
  onToggle: () => void;
};

/** Round mic button: filled while the mic is on, outlined while muted. */
export function MicToggleButton({
  isMicEnabled,
  disabled,
  onToggle,
}: MicToggleButtonProps) {
  return (
    <button
      type="button"
      onClick={onToggle}
      disabled={disabled}
      aria-pressed={!isMicEnabled}
      aria-label={isMicEnabled ? "Mute microphone" : "Unmute microphone"}
      className={cn(
        "flex size-14 cursor-pointer items-center justify-center rounded-full transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/40 disabled:pointer-events-none disabled:opacity-50 sm:size-16 [&_svg]:size-6",
        isMicEnabled
          ? "bg-primary text-primary-foreground hover:bg-primary/90"
          : "border border-border bg-card text-foreground hover:bg-accent",
      )}
    >
      {isMicEnabled ? <Mic aria-hidden /> : <MicOff aria-hidden />}
    </button>
  );
}
