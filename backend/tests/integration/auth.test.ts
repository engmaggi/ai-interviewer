/**
 * Real route -> schema -> service -> Supabase client. Only the edges are fake:
 * Supabase's HTTP API (fetch) and the repositories (database).
 */
import { calls, jar, resetState, stubSupabase } from "../support/setup";
import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it, mock } from "node:test";
import { POST as forgotPassword } from "@/app/api/auth/forgot-password/route";
import { POST as login } from "@/app/api/auth/login/route";
import { POST as logout } from "@/app/api/auth/logout/route";
import { POST as register } from "@/app/api/auth/register/route";
import { POST as resetPassword } from "@/app/api/auth/reset-password/route";
import { GET as getMe, PATCH as patchMe } from "@/app/api/me/route";
import { requireAdmin } from "@/lib/auth/guards";
import { developerRolesRepository } from "@/modules/developer-roles/developer-roles.repository";
import { profilesRepository, type ProfileRecord } from "@/modules/profiles/profiles.repository";
import { json, request } from "../support/http";

const USER_ID = "11111111-1111-4111-8111-111111111111";
const user = { id: USER_ID, aud: "authenticated", email: "user@example.com", app_metadata: {}, user_metadata: {} };
const credentials = { email: "user@example.com", password: "Passw0rd", captchaToken: "captcha" };
const registration = {
  ...credentials,
  email: "User@Example.com",
  displayName: "Test User",
  developerRole: "frontend_developer",
  targetSeniority: "mid",
  yearsOfExperience: 3,
};
const profile: ProfileRecord = {
  id: USER_ID,
  displayName: "Test User",
  accountType: "user",
  developerRole: "frontend_developer",
  targetSeniority: "mid",
  yearsOfExperience: 3,
  createdAt: new Date("2026-01-01"),
  updatedAt: new Date("2026-01-02"),
  role: { code: "frontend_developer", label: "Frontend Developer" },
};

const b64 = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");
function session() {
  const exp = Math.floor(Date.now() / 1000) + 3600;
  return {
    // HS256: the client verifies it by asking Supabase (GET /user), which we stub.
    access_token: `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: USER_ID, email: user.email, exp })}.c2ln`,
    refresh_token: "refresh",
    token_type: "bearer",
    expires_in: 3600,
    expires_at: exp,
    user,
  };
}
const authError = (status: number, code: string) => ({ status, body: { code: status, error_code: code, msg: "detail" } });

const SIGNUP = "POST /auth/v1/signup";
const TOKEN = "POST /auth/v1/token";
const RECOVER = "POST /auth/v1/recover";
const USER = "GET /auth/v1/user";
const UPDATE = "PUT /auth/v1/user";
const LOGOUT = "POST /auth/v1/logout";

const post = (handler: typeof register, body?: unknown, headers?: Record<string, string>) =>
  handler(request("/", { body, headers }), undefined);

/** Signs in through the real route, leaving the session in the cookie jar. */
async function signIn() {
  stubSupabase({
    [TOKEN]: { status: 200, body: session() },
    [USER]: { status: 200, body: user },
    [UPDATE]: { status: 200, body: user },
    [LOGOUT]: { status: 204 },
  });
  assert.equal((await post(login, credentials)).status, 200);
  calls.length = 0;
}

beforeEach(() => {
  resetState();
  mock.method(console, "error", () => {});
  mock.method(profilesRepository, "findOwn", async () => profile);
  mock.method(
    developerRolesRepository,
    "findActiveByCode",
    (async (code: string) =>
      code === "frontend_developer" ? { code } : null) as unknown as typeof developerRolesRepository.findActiveByCode,
  );
});
afterEach(() => mock.restoreAll());

describe("POST /api/auth/register", () => {
  it("returns 202 and sends Supabase the trigger's metadata and the captcha token", async () => {
    stubSupabase({ [SIGNUP]: { status: 200, body: user } });
    const response = await post(register, registration);

    assert.equal(response.status, 202);
    assert.equal(calls.length, 1);
    const { body } = calls[0]!;
    assert.equal(body.email, "user@example.com");
    assert.deepEqual(body.data, {
      display_name: "Test User",
      developer_role: "frontend_developer",
      target_seniority: "mid",
      years_of_experience: 3,
    });
    assert.deepEqual(body.gotrue_meta_security, { captcha_token: "captcha" });
    assert.equal(jar.has("sb-supabase-auth-token"), false, "unconfirmed users get no session");
  });

  for (const code of ["user_already_exists", "email_exists"]) {
    it(`answers ${code} exactly like a new email (no account enumeration)`, async () => {
      stubSupabase({ [SIGNUP]: { status: 200, body: user } });
      const fresh = await post(register, registration);
      stubSupabase({ [SIGNUP]: authError(422, code) });
      const existing = await post(register, registration);

      assert.equal(existing.status, fresh.status);
      assert.equal(await existing.text(), await fresh.text());
    });
  }

  it("rejects an unknown role before calling Supabase", async () => {
    const response = await post(register, { ...registration, developerRole: "astronaut" });
    assert.equal(response.status, 400);
    assert.equal((await json(response)).error?.code, "INVALID_DEVELOPER_ROLE");
    assert.equal(calls.length, 0);
  });

  it("never lets a client choose its account type", async () => {
    assert.equal((await post(register, { ...registration, accountType: "admin" })).status, 400);
    assert.equal(calls.length, 0);
  });

  it("blocks a foreign origin before calling Supabase", async () => {
    assert.equal((await post(register, registration, { origin: "http://evil.test" })).status, 403);
    assert.equal(calls.length, 0);
  });

  const failures: [number, string, number, string][] = [
    [400, "captcha_failed", 400, "CAPTCHA_FAILED"],
    [429, "over_email_send_rate_limit", 429, "RATE_LIMITED"],
    [422, "weak_password", 400, "WEAK_PASSWORD"],
    [500, "unexpected_failure", 502, "UPSTREAM_ERROR"],
  ];
  for (const [upstream, code, status, expected] of failures) {
    it(`reports ${code} as ${status} ${expected}`, async () => {
      stubSupabase({ [SIGNUP]: authError(upstream, code) });
      const response = await post(register, registration);
      assert.equal(response.status, status);
      assert.equal((await json(response)).error?.code, expected);
    });
  }
});

describe("POST /api/auth/login", () => {
  it("returns the profile and stores the session in HttpOnly cookies", async () => {
    stubSupabase({ [TOKEN]: { status: 200, body: session() } });
    const response = await post(login, credentials);

    assert.equal(response.status, 200);
    const { data } = await json(response);
    assert.equal(data?.id, USER_ID);
    assert.equal(data?.email, "user@example.com");
    assert.ok(jar.size > 0);
    for (const { options } of jar.values()) assert.equal(options?.httpOnly, true);
  });

  for (const [code, status, expected] of [
    ["invalid_credentials", 401, "INVALID_CREDENTIALS"],
    ["email_not_confirmed", 403, "EMAIL_NOT_CONFIRMED"],
  ] as const) {
    it(`reports ${code} as ${status} and sets no cookies`, async () => {
      stubSupabase({ [TOKEN]: authError(400, code) });
      const response = await post(login, credentials);
      assert.equal(response.status, status);
      assert.equal((await json(response)).error?.code, expected);
      assert.equal(jar.size, 0);
    });
  }

  it("requires a captcha token", async () => {
    assert.equal((await post(login, { ...credentials, captchaToken: undefined })).status, 400);
    assert.equal(calls.length, 0);
  });
});

describe("POST /api/auth/forgot-password", () => {
  const body = { email: "user@example.com", captchaToken: "captcha" };

  it("gives the same answer when Supabase rejects the email", async () => {
    stubSupabase({ [RECOVER]: { status: 200 } });
    const sent = await post(forgotPassword, body);
    stubSupabase({ [RECOVER]: authError(400, "user_not_found") });
    const unsent = await post(forgotPassword, body);

    assert.deepEqual([sent.status, unsent.status], [202, 202]);
    assert.equal(await sent.text(), await unsent.text());
  });

  it("reports captcha and rate-limit problems", async () => {
    stubSupabase({ [RECOVER]: authError(400, "captcha_failed") });
    assert.equal((await post(forgotPassword, body)).status, 400);
    stubSupabase({ [RECOVER]: authError(429, "over_email_send_rate_limit") });
    assert.equal((await post(forgotPassword, body)).status, 429);
  });
});

describe("POST /api/auth/reset-password", () => {
  it("requires the recovery session from the email link", async () => {
    const response = await post(resetPassword, { password: "NewPassw0rd" });
    assert.equal(response.status, 401);
    assert.equal((await json(response)).error?.code, "RESET_LINK_INVALID");
  });

  it("changes the password, then signs out the other devices", async () => {
    await signIn();
    assert.equal((await post(resetPassword, { password: "NewPassw0rd" })).status, 200);

    const steps = calls.map((c) => `${c.method} ${c.path}`);
    assert.ok(steps.includes(UPDATE));
    assert.ok(steps.indexOf(UPDATE) < steps.indexOf(LOGOUT), "password first, then sign-out");
    assert.equal(calls.find((c) => c.method === "PUT")?.body.password, "NewPassw0rd");
    assert.ok(jar.size > 0, "this device stays signed in");
  });
});

describe("POST /api/auth/logout", () => {
  it("clears the session cookies", async () => {
    await signIn();
    assert.equal((await post(logout)).status, 204);
    assert.equal(jar.size, 0);
  });

  it("is safe when nobody is signed in", async () => {
    assert.equal((await post(logout)).status, 204);
  });
});

describe("/api/me", () => {
  const get = () => getMe(request("/", { method: "GET" }), undefined);
  const patch = (body: unknown) => patchMe(request("/", { method: "PATCH", body }), undefined);

  it("rejects anonymous callers", async () => {
    assert.equal((await get()).status, 401);
  });

  it("rejects a token Supabase does not accept", async () => {
    await signIn();
    stubSupabase({ [USER]: authError(403, "bad_jwt"), [LOGOUT]: { status: 204 } });
    assert.equal((await get()).status, 401);
  });

  it("returns the signed-in user's profile", async () => {
    await signIn();
    const response = await get();
    assert.equal(response.status, 200);
    assert.equal((await json(response)).data?.id, USER_ID);
  });

  it("returns 401 when the account was deleted", async () => {
    await signIn();
    mock.method(profilesRepository, "findOwn", async () => null);
    const response = await get();
    assert.equal(response.status, 401);
    assert.equal((await json(response)).error?.code, "ACCOUNT_NOT_FOUND");
  });

  it("updates only the caller's own profile", async () => {
    await signIn();
    const update = mock.method(profilesRepository, "updateOwn", async () => ({ ...profile, displayName: "Renamed" }));
    const response = await patch({ displayName: "Renamed" });
    assert.equal((await json(response)).data?.displayName, "Renamed");
    assert.deepEqual(update.mock.calls[0]?.arguments, [USER_ID, { displayName: "Renamed" }]);
  });

  it("refuses to change accountType or use an unknown role", async () => {
    await signIn();
    const update = mock.method(profilesRepository, "updateOwn", async () => profile);
    assert.equal((await patch({ accountType: "admin" })).status, 400);
    assert.equal((await patch({ developerRole: "astronaut" })).status, 400);
    assert.equal(update.mock.callCount(), 0);
  });
});

describe("requireAdmin", () => {
  const as = (accountType: "user" | "admin" | null) =>
    mock.method(
      profilesRepository,
      "findAccountType",
      (async () => accountType && { accountType }) as unknown as typeof profilesRepository.findAccountType,
    );

  it("allows admins", async () => {
    await signIn();
    as("admin");
    assert.equal((await requireAdmin()).id, USER_ID);
  });

  it("rejects a token whose live session belongs to someone else", async () => {
    await signIn();
    as("admin");
    stubSupabase({ [USER]: { status: 200, body: { ...user, id: "33333333-3333-4333-8333-333333333333" } } });
    await assert.rejects(requireAdmin(), { status: 401, code: "UNAUTHENTICATED" });
  });

  it("rejects anonymous callers, ordinary users and deleted accounts", async () => {
    await assert.rejects(requireAdmin(), { status: 401 });
    await signIn();
    as("user");
    await assert.rejects(requireAdmin(), { status: 403, code: "ADMIN_REQUIRED" });
    as(null);
    await assert.rejects(requireAdmin(), { status: 401, code: "ACCOUNT_NOT_FOUND" });
  });
});
