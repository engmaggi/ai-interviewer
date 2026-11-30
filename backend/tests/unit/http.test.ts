import "../support/setup";
import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { z } from "zod";
import { NotFoundError } from "@/lib/errors";
import { parseBody, parseQuery, route } from "@/lib/http/handler";
import { noContent, ok } from "@/lib/http/responses";
import { json, request } from "../support/http";

const handler = route(async () => ok({ done: true }));
const status = async (headers: Record<string, string>, method = "POST") =>
  (await handler(request("/x", { method, headers }), undefined)).status;

describe("origin check", () => {
  afterEach(() => {
    process.env.ALLOWED_ORIGINS = "";
  });

  it("accepts our own origin and requests without one", async () => {
    assert.equal(await status({ origin: "http://app.test" }), 200);
    assert.equal(await status({}), 200);
  });

  for (const method of ["POST", "PUT", "PATCH", "DELETE"]) {
    it(`blocks a foreign origin on ${method}`, async () => {
      const response = await handler(request("/x", { method, headers: { origin: "http://evil.test" } }), undefined);
      assert.equal(response.status, 403);
      assert.equal((await json(response)).error?.code, "BAD_ORIGIN");
    });
  }

  it("does not check GET", async () => {
    assert.equal(await status({ origin: "http://evil.test" }, "GET"), 200);
  });

  it("accepts ALLOWED_ORIGINS entries, ignoring spaces and trailing slashes", async () => {
    process.env.ALLOWED_ORIGINS = " https://one.test/ , https://two.test,,";
    assert.equal(await status({ origin: "https://one.test" }), 200);
    assert.equal(await status({ origin: "https://two.test" }), 200);
  });

  it("matches exactly: no lookalikes, other schemes, other ports or 'null'", async () => {
    process.env.ALLOWED_ORIGINS = "https://one.test";
    for (const origin of ["https://one.test.evil.test", "http://one.test", "https://one.test:8443", "null"]) {
      assert.equal(await status({ origin }), 403, origin);
    }
  });
});

describe("error responses", () => {
  const failing = (error: Error) =>
    route(async () => {
      throw error;
    })(request("/x"), undefined);

  it("serialises application errors", async () => {
    const response = await failing(new NotFoundError("Nope.", "GONE"));
    assert.equal(response.status, 404);
    assert.deepEqual(await json(response), { error: { code: "GONE", message: "Nope." } });
  });

  it("hides unexpected errors from the client but logs them", async (t) => {
    const log = t.mock.method(console, "error", () => {});
    const response = await failing(new Error("db password is hunter2"));
    const text = await response.text();
    assert.equal(response.status, 500);
    assert.match(text, /INTERNAL_ERROR/);
    assert.doesNotMatch(text, /hunter2/);
    assert.equal(log.mock.callCount(), 1);
  });

  it("never allows responses to be cached", async () => {
    for (const response of [ok({}), noContent(), await failing(new NotFoundError())]) {
      assert.equal(response.headers.get("cache-control"), "no-store");
    }
  });
});

describe("request parsing", () => {
  const schema = z.object({ user: z.object({ name: z.string() }) });
  const parse = route(async (req) => ok(await parseBody(req, schema)));

  it("returns INVALID_JSON for malformed JSON", async () => {
    const response = await parse(request("/x", { body: "{oops" }), undefined);
    assert.equal(response.status, 400);
    assert.equal((await json(response)).error?.code, "INVALID_JSON");
  });

  it("reports the path of every invalid field", async () => {
    const response = await parse(request("/x", { body: { user: { name: 1 } } }), undefined);
    const { error } = await json(response);
    assert.equal(response.status, 400);
    assert.equal(error?.code, "VALIDATION_ERROR");
    assert.deepEqual(error?.details?.map((d) => d.path), ["user.name"]);
  });

  it("parses the query string", () => {
    const result = parseQuery(request("/x?page=2", { method: "GET" }), z.object({ page: z.coerce.number() }));
    assert.deepEqual(result, { page: 2 });
  });
});
