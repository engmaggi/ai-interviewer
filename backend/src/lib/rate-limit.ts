import "server-only";
import { RateLimitError } from "@/lib/errors";

// On globalThis so dev-mode module reloads don't reset the counters.
const store = globalThis as unknown as { rateLimitHits?: Map<string, number[]> };

/**
 * Sliding-window limit per user, kept in memory: it resets on restart and each server
 * instance counts separately. Move it to the database or Redis before scaling out.
 *
 * `take` throws when the limit is reached, otherwise counts one use and returns a
 * function that gives it back (call it when the work failed).
 */
export function createRateLimiter(name: string, limit: number, windowMs: number) {
  const hits = (store.rateLimitHits ??= new Map<string, number[]>());

  return {
    take(userId: string): () => void {
      const now = Date.now();
      const key = `${name}:${userId}`;

      // Drop expired entries of every user, so the map cannot grow forever.
      for (const [k, times] of hits) {
        if (!k.startsWith(`${name}:`)) continue;
        const live = times.filter((t) => t > now - windowMs);
        if (live.length) hits.set(k, live);
        else hits.delete(k);
      }

      const used = hits.get(key) ?? [];
      if (used.length >= limit) {
        const minutes = Math.max(1, Math.ceil(((used[0] ?? now) + windowMs - now) / 60_000));
        throw new RateLimitError(
          `You have reached the limit of ${limit} per hour. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`,
        );
      }

      hits.set(key, [...used, now]);
      return () => {
        const current = hits.get(key) ?? [];
        const index = current.lastIndexOf(now);
        if (index >= 0) hits.set(key, current.filter((_, i) => i !== index));
      };
    },
  };
}
