/** Remembers the candidate's chosen mic and speaker in this browser. */

export type AudioDeviceKind = "audioinput" | "audiooutput";

const key = (kind: AudioDeviceKind) => `orbit.voice.${kind}`;

export function readSavedDevice(kind: AudioDeviceKind): string | undefined {
  try {
    return window.localStorage.getItem(key(kind)) ?? undefined;
  } catch {
    return undefined; // storage blocked (private mode etc.): use the system default
  }
}

export function saveDevice(kind: AudioDeviceKind, deviceId: string) {
  try {
    window.localStorage.setItem(key(kind), deviceId);
  } catch {
    // not remembered, but the switch itself still works
  }
}

/** Chrome and Edge can route audio to a chosen speaker; Firefox and Safari mostly cannot. */
export function canChooseSpeaker() {
  return (
    typeof HTMLAudioElement !== "undefined" &&
    "setSinkId" in HTMLAudioElement.prototype
  );
}
