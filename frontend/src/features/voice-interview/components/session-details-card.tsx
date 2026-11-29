"use client";

import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";

import type { AudioDeviceKind } from "../lib/audio-device-storage";
import { formatDuration } from "../lib/format-duration";
import { DeviceSelect } from "./device-select";

type SessionDetailsCardProps = {
  className?: string;
  elapsedSeconds: number;
  /** Hide the device pickers, e.g. once the interview is over. */
  showDevices: boolean;
  devices: Record<AudioDeviceKind, MediaDeviceInfo[]>;
  activeDevices: Partial<Record<AudioDeviceKind, string>>;
  speakerSelectable: boolean;
  onSelectDevice: (kind: AudioDeviceKind, deviceId: string) => Promise<void>;
};

/** Session duration, mic/speaker pickers, and the transcript notice. */
export function SessionDetailsCard({
  className,
  elapsedSeconds,
  showDevices,
  devices,
  activeDevices,
  speakerSelectable,
  onSelectDevice,
}: SessionDetailsCardProps) {
  return (
    <Card padding="none" className={cn("gap-0 p-4 sm:p-6", className)}>
      <p className="text-label-sm text-muted-foreground uppercase">
        Session details
      </p>

      <dl className="mt-5 flex items-center justify-between text-body-sm">
        <dt className="text-muted-foreground">Duration</dt>
        <dd className="font-medium text-foreground tabular-nums">
          {formatDuration(elapsedSeconds)}
        </dd>
      </dl>

      {showDevices && devices.audioinput.length > 0 ? (
        <div className="mt-5 flex flex-col gap-3">
          <DeviceSelect
            kind="audioinput"
            label="Microphone"
            devices={devices.audioinput}
            value={activeDevices.audioinput}
            onChange={onSelectDevice}
          />
          {speakerSelectable && devices.audiooutput.length > 0 ? (
            <DeviceSelect
              kind="audiooutput"
              label="Speaker"
              devices={devices.audiooutput}
              value={activeDevices.audiooutput}
              onChange={onSelectDevice}
            />
          ) : null}
        </div>
      ) : null}

      <p className="mt-5 text-body-sm text-muted-foreground">
        Your transcript is used to evaluate this assessment.
      </p>
    </Card>
  );
}
