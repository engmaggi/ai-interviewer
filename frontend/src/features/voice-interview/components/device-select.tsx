"use client";

import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";

import type { AudioDeviceKind } from "../lib/audio-device-storage";

type DeviceSelectProps = {
  kind: AudioDeviceKind;
  label: string;
  devices: MediaDeviceInfo[];
  value?: string;
  onChange: (kind: AudioDeviceKind, deviceId: string) => Promise<void>;
};

/** Picks the microphone or speaker used for the voice session. */
export function DeviceSelect({
  kind,
  label,
  devices,
  value,
  onChange,
}: DeviceSelectProps) {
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
