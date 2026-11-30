/**
 * Import this FIRST in every test file. It makes tests hermetic:
 *  - fake env values override the machine's, so no real service can be reached;
 *  - fetch throws unless a test stubs it;
 *  - next/headers cookies() is backed by an in-memory jar (no Next.js server needed).
 * `node --test` runs each file in its own process, so nothing leaks between files.
 */
import { createRequire } from "node:module";
import path from "node:path";

export const AGENT_SECRET = "test-agent-secret-that-is-long-enough-1234";

Object.assign(process.env, {
  NEXT_PUBLIC_APP_URL: "http://app.test",
  NEXT_PUBLIC_SUPABASE_URL: "http://supabase.test",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "test-publishable-key",
  SUPABASE_SECRET_KEY: "test-secret-key",
  DATABASE_URL: "postgresql://test:test@127.0.0.1:1/test",
  DIRECT_URL: "postgresql://test:test@127.0.0.1:1/test",
  GROQ_API_KEY: "test-groq-key",
  AGENT_API_SECRET: AGENT_SECRET,
  ALLOWED_ORIGINS: "",
});

export const jar = new Map<string, { value: string; options?: Record<string, unknown> }>();

const cookieStore = {
  getAll: () => [...jar].map(([name, { value }]) => ({ name, value })),
  set(name: string, value: string, options?: Record<string, unknown>) {
    // Same as a browser: maxAge 0 deletes the cookie.
    if (!value || options?.maxAge === 0) jar.delete(name);
    else jar.set(name, { value, options });
  },
};

const nodeRequire = createRequire(path.join(process.cwd(), "package.json"));
const headersPath = nodeRequire.resolve("next/headers");
nodeRequire.cache[headersPath] = {
  id: headersPath,
  filename: headersPath,
  loaded: true,
  children: [],
  paths: [],
  exports: { cookies: async () => cookieStore },
} as unknown as NodeJS.Module;

export type Call = { method: string; path: string; body: Record<string, unknown> };
type Reply = { status: number; body?: unknown };

export const calls: Call[] = [];
let replies: Record<string, Reply> = {};

/** Canned Supabase Auth replies, keyed by "METHOD /path". Any other request throws. */
export function stubSupabase(next: Record<string, Reply>) {
  replies = next;
}

globalThis.fetch = async (input, init) => {
  const request = new Request(input, init);
  const url = new URL(request.url);
  const reply = replies[`${request.method} ${url.pathname}`];
  if (url.origin !== "http://supabase.test" || !reply) {
    throw new Error(`Unexpected network call: ${request.method} ${request.url}`);
  }
  const text = await request.text();
  calls.push({ method: request.method, path: url.pathname, body: text ? JSON.parse(text) : {} });
  return new Response(reply.status === 204 ? null : JSON.stringify(reply.body ?? {}), {
    status: reply.status,
    headers: { "Content-Type": "application/json" },
  });
};

export function resetState() {
  jar.clear();
  calls.length = 0;
  replies = {};
}
