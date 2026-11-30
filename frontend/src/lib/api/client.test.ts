import { api, ApiError } from "./client";
import { applyApiError } from "./form-errors";

const mockFetch = jest.fn();
const originalFetch = global.fetch;

beforeEach(() => {
  mockFetch.mockReset();
  global.fetch = mockFetch;
});

afterAll(() => {
  global.fetch = originalFetch;
});

function reply(status: number, json: () => Promise<unknown>) {
  mockFetch.mockResolvedValue({ status, ok: status < 400, json });
}

describe("api client", () => {
  it("unwraps data from a successful response", async () => {
    reply(200, async () => ({ data: { id: 1 } }));
    await expect(api.get("/api/x")).resolves.toEqual({ id: 1 });
  });

  it("sends the body as JSON", async () => {
    reply(200, async () => ({ data: null }));
    await api.post("/api/x", { a: 1 });

    const [url, init] = mockFetch.mock.calls[0];
    expect(url).toBe("/api/x");
    expect(init).toMatchObject({ method: "POST", body: '{"a":1}' });
    expect(init.headers.get("Content-Type")).toBe("application/json");
  });

  it("returns undefined for 204", async () => {
    reply(204, () => Promise.reject(new Error("no body")));
    await expect(api.delete("/api/x")).resolves.toBeUndefined();
  });

  it("turns a network failure into an ApiError", async () => {
    mockFetch.mockRejectedValue(new TypeError("failed"));
    await expect(api.get("/api/x")).rejects.toMatchObject({
      status: 0,
      code: "NETWORK_ERROR",
    });
  });

  it("keeps the backend's code and the first message per field", async () => {
    reply(400, async () => ({
      error: {
        code: "VALIDATION_ERROR",
        message: "Invalid.",
        details: [
          { path: "email", message: "First" },
          { path: "email", message: "Second" },
          { path: "profile.name", message: "Nested" },
        ],
      },
    }));
    await expect(api.post("/api/x", {})).rejects.toMatchObject({
      status: 400,
      code: "VALIDATION_ERROR",
      message: "Invalid.",
      fieldErrors: { email: "First", profile: "Nested" },
    });
  });

  it.each([200, 502])(
    "rejects a non-JSON %i response (e.g. a proxy's error page)",
    async (status) => {
      reply(status, () => Promise.reject(new SyntaxError("<html>")));
      await expect(api.get("/api/x")).rejects.toMatchObject({
        status,
        code: "UNEXPECTED_RESPONSE",
      });
    },
  );
});

describe("applyApiError", () => {
  const fields = ["email"] as const;

  it("puts field errors on their fields", () => {
    const setError = jest.fn();
    const error = new ApiError(400, "VALIDATION_ERROR", "Invalid.", {
      email: "Bad email",
    });

    expect(applyApiError<{ email: string }>(error, setError, fields)).toMatch(
      /highlighted fields/,
    );
    expect(setError).toHaveBeenCalledWith("email", { message: "Bad email" });
  });

  it("falls back to the message for fields the form does not have", () => {
    const setError = jest.fn();
    const error = new ApiError(400, "VALIDATION_ERROR", "Invalid.", {
      captchaToken: "Required",
    });

    expect(applyApiError<{ email: string }>(error, setError, fields)).toBe(
      "Invalid.",
    );
    expect(setError).not.toHaveBeenCalled();
  });

  it("hides the details of unexpected errors", () => {
    expect(
      applyApiError<{ email: string }>(new Error("secret"), jest.fn(), fields),
    ).not.toContain("secret");
  });
});
