/** 3 → "03". */
export function padTwo(value: number) {
  return String(value).padStart(2, "0");
}

/** 75 → "01:15". */
export function formatDuration(totalSeconds: number) {
  return `${padTwo(Math.floor(totalSeconds / 60))}:${padTwo(totalSeconds % 60)}`;
}
