import { NextRequest } from "next/server";

type Options = { method?: string; body?: unknown; headers?: Record<string, string> };

/** A request to our own API. A string body is sent as is (e.g. malformed JSON). */
export function request(path: string, { method = "POST", body, headers }: Options = {}) {
  return new NextRequest(`http://app.test${path}`, {
    method,
    headers: { "Content-Type": "application/json", ...headers },
    body: body === undefined || typeof body === "string" ? body : JSON.stringify(body),
  });
}

type Body = {
  data?: Record<string, unknown>;
  error?: { code: string; message: string; details?: { path: string; message: string }[] };
};

export async function json(response: Response): Promise<Body> {
  return (await response.json()) as Body;
}
