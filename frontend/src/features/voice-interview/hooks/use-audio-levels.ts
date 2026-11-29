"use client";

import { useEffect, useRef } from "react";

type UseAudioLevelsOptions = {
  /** Number of frequency bands to publish as `--band-0` … `--band-{n-1}`. 0 = level only. */
  bands?: number;
  /** Amplifies quiet voices so normal speech fills the 0–1 range. */
  gain?: number;
};

/** Speech energy sits below ~4 kHz; higher bins are mostly empty and flatten the bars. */
const VOICE_MAX_HZ = 4000;
const ATTACK = 0.5;
const DECAY = 0.12;

/**
 * Reads live loudness from an audio track and writes it to CSS variables on
 * the returned element: `--level` (0–1) and one `--band-i` (0–1) per band.
 * Values are written straight to the DOM on each animation frame, so the
 * component does not re-render 60 times a second.
 */
export function useAudioLevels<T extends HTMLElement>(
  track: MediaStreamTrack | null | undefined,
  { bands = 0, gain = 2.5 }: UseAudioLevelsOptions = {},
) {
  const ref = useRef<T>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const reset = () => {
      el.style.setProperty("--level", "0");
      for (let i = 0; i < bands; i++) el.style.setProperty(`--band-${i}`, "0");
    };

    if (!track || track.readyState === "ended") {
      reset();
      return;
    }

    const context = new AudioContext();
    // The session starts from a click, so resuming is allowed.
    void context.resume().catch(() => {});
    const source = context.createMediaStreamSource(new MediaStream([track]));
    const analyser = context.createAnalyser();
    analyser.fftSize = 512;
    analyser.smoothingTimeConstant = 0.6;
    source.connect(analyser);

    const timeData = new Uint8Array(analyser.fftSize);
    const freqData = new Uint8Array(analyser.frequencyBinCount);
    const hzPerBin = context.sampleRate / analyser.fftSize;
    const voiceBins = Math.max(bands, Math.floor(VOICE_MAX_HZ / hzPerBin));
    const smoothedBands = new Float32Array(bands);
    let level = 0;
    let frame = 0;

    const smooth = (current: number, target: number) =>
      current + (target - current) * (target > current ? ATTACK : DECAY);

    const tick = () => {
      analyser.getByteTimeDomainData(timeData);
      let sum = 0;
      for (const sample of timeData) {
        const centered = (sample - 128) / 128;
        sum += centered * centered;
      }
      const rms = Math.sqrt(sum / timeData.length);
      level = smooth(level, Math.min(1, rms * gain * 2));
      el.style.setProperty("--level", level.toFixed(3));

      if (bands > 0) {
        analyser.getByteFrequencyData(freqData);
        const binsPerBand = voiceBins / bands;
        for (let i = 0; i < bands; i++) {
          const start = Math.floor(i * binsPerBand);
          const end = Math.max(start + 1, Math.floor((i + 1) * binsPerBand));
          let bandSum = 0;
          for (let bin = start; bin < end; bin++) bandSum += freqData[bin];
          const value = Math.min(
            1,
            (bandSum / (end - start) / 255) * (gain / 1.5),
          );
          smoothedBands[i] = smooth(smoothedBands[i], value);
          el.style.setProperty(`--band-${i}`, smoothedBands[i].toFixed(3));
        }
      }

      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frame);
      source.disconnect();
      void context.close().catch(() => {});
      reset();
    };
  }, [track, bands, gain]);

  return ref;
}
