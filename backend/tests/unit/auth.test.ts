import { AGENT_SECRET } from "../support/setup";
import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { AuthError } from "@supabase/supabase-js";
import { requireAgent } from "@/lib/auth/agent-guard";
import { mapAuthError } from "@/modules/auth/auth.errors";
import { registerSchema, resetPasswordSchema } from "@/modules/auth/auth.schemas";
import { updateProfileSchema } from "@/modules/profiles/profiles.schemas";
import { request } from "../support/http";

const valid = {
  email: "new@example.com",
  password: "Passw0rd",
  displayName: "Test User",
  developerRole: "frontend_developer",
  targetSeniority: "mid",
  yearsOfExperience: 3,
  captchaToken: "token",
};

describe("registerSchema", () => {
  it("accepts a valid registration", () => {
    assert.deepEqual(registerSchema.parse(valid), valid);
  });

  it("normalises the email and display name", () => {
    const parsed = registerSchema.parse({ ...valid, email: "  NEW@Example.COM ", displayName: " Test User " });
    assert.equal(parsed.email, "new@example.com");
    assert.equal(parsed.displayName, "Test User");
  });

  it("rejects accountType, so nobody can register as an admin", () => {
    assert.equal(registerSchema.safeParse({ ...valid, accountType: "admin" }).success, false);
  });

  for (const field of Object.keys(valid)) {
    it(`requires ${field}`, () => {
      assert.equal(registerSchema.safeParse({ ...valid, [field]: undefined }).success, false);
    });
  }

  const invalid: [string, object][] = [
    ["a malformed email", { email: "nope" }],
    ["a blank display name", { displayName: "   " }],
    ["a display name over 80 characters", { displayName: "x".repeat(81) }],
    ["a malformed role code", { developerRole: "Frontend Dev" }],
    ["an unknown seniority", { targetSeniority: "principal" }],
    ["negative experience", { yearsOfExperience: -1 }],
    ["experience above 60", { yearsOfExperience: 61 }],
    ["fractional experience", { yearsOfExperience: 1.5 }],
    ["an empty captcha token", { captchaToken: "" }],
  ];
  for (const [name, change] of invalid) {
    it(`rejects ${name}`, () => {
      assert.equal(registerSchema.safeParse({ ...valid, ...change }).success, false);
    });
  }
});

describe("password rules", () => {
  const accepts = (password: string) => resetPasswordSchema.safeParse({ password }).success;

  it("enforces 8 to 72 characters", () => {
    assert.equal(accepts("abcdef1"), false);
    assert.equal(accepts("abcdefg1"), true);
    assert.equal(accepts("a1".repeat(36)), true);
    assert.equal(accepts("a1".repeat(36) + "a"), false);
  });

  it("requires a letter and a number", () => {
    assert.equal(accepts("abcdefgh"), false);
    assert.equal(accepts("12345678"), false);
  });
});

describe("updateProfileSchema", () => {
  it("accepts a partial update", () => {
    assert.equal(updateProfileSchema.safeParse({ yearsOfExperience: 0 }).success, true);
  });

  it("rejects an empty update and privilege escalation", () => {
    assert.equal(updateProfileSchema.safeParse({}).success, false);
    assert.equal(updateProfileSchema.safeParse({ displayName: "Test", accountType: "admin" }).success, false);
  });
});

describe("mapAuthError", () => {
  const cases: [string, number, string][] = [
    ["captcha_failed", 400, "CAPTCHA_FAILED"],
    ["over_request_rate_limit", 429, "RATE_LIMITED"],
    ["over_email_send_rate_limit", 429, "RATE_LIMITED"],
    ["weak_password", 400, "WEAK_PASSWORD"],
    ["same_password", 400, "SAME_PASSWORD"],
    ["invalid_credentials", 401, "INVALID_CREDENTIALS"],
    ["email_not_confirmed", 403, "EMAIL_NOT_CONFIRMED"],
    ["user_banned", 403, "ACCOUNT_DISABLED"],
    ["session_expired", 401, "SESSION_INVALID"],
    ["user_not_found", 401, "SESSION_INVALID"],
  ];
  for (const [code, status, expected] of cases) {
    it(`maps ${code} to ${status} ${expected}`, () => {
      const error = mapAuthError(new AuthError("internal detail", 400, code));
      assert.equal(error.status, status);
      assert.equal(error.code, expected);
      assert.doesNotMatch(error.message, /internal detail/);
    });
  }

  it("logs unknown errors and hides their details", (t) => {
    const log = t.mock.method(console, "error", () => {});
    const rejected = mapAuthError(new AuthError("internal detail", 422, "something_new"));
    const upstream = mapAuthError(new AuthError("internal detail", 500, "unexpected_failure"));
    const unreachable = mapAuthError(new AuthError("internal detail"));

    assert.deepEqual([rejected.status, rejected.code], [400, "AUTH_REJECTED"]);
    assert.deepEqual([upstream.status, upstream.code], [502, "UPSTREAM_ERROR"]);
    assert.equal(unreachable.status, 502);
    for (const error of [rejected, upstream, unreachable]) assert.doesNotMatch(error.message, /internal detail/);
    assert.equal(log.mock.callCount(), 3);
  });
});

describe("requireAgent", () => {
  const call = (authorization?: string) =>
    requireAgent(request("/x", { headers: authorization ? { authorization } : {} }));

  afterEach(() => {
    process.env.AGENT_API_SECRET = AGENT_SECRET;
  });

  it("accepts the right secret", () => {
    assert.doesNotThrow(() => call(`Bearer ${AGENT_SECRET}`));
  });

  for (const header of [undefined, "Bearer ", "Bearer wrong", `Bearer ${AGENT_SECRET}x`, AGENT_SECRET, `Basic ${AGENT_SECRET}`]) {
    it(`rejects the header ${header?.replace(AGENT_SECRET, "<secret>") ?? "(missing)"}`, () => {
      assert.throws(() => call(header), { status: 401, code: "AGENT_UNAUTHORIZED" });
    });
  }

  it("fails closed when the server secret is missing or too short", () => {
    process.env.AGENT_API_SECRET = "short";
    assert.throws(() => call("Bearer short"), { status: 503, code: "AGENT_NOT_CONFIGURED" });
    delete process.env.AGENT_API_SECRET;
    assert.throws(() => call("Bearer undefined"), { status: 503 });
  });
});
