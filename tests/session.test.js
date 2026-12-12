const assert = require("node:assert/strict");
const { test } = require("node:test");
const { sessionConfig } = require("../packages/session");

const local = {
  NEXTAUTH_SECRET: crypto.randomUUID(),
  NEXTAUTH_URL: "http://localhost:3000",
  DOXIE_LOCAL_HTTP: "true",
};

test("HTTP requires an explicit opt-in and a loopback host", () => {
  for (const host of ["localhost", "127.0.0.1", "[::1]"]) {
    const env = { ...local, NEXTAUTH_URL: `http://${host}:3000/` };
    assert.equal(sessionConfig(env).secureCookie, false);
    for (const flag of [undefined, "false", "1"]) {
      assert.throws(() => sessionConfig({ ...env, DOXIE_LOCAL_HTTP: flag }), /NEXTAUTH_URL/);
    }
  }
});

test("reject invalid origins even with local HTTP enabled", () => {
  for (const url of [
    undefined, "", "invalid", "ftp://localhost", "http://0.0.0.0",
    "http://example.test", "http://localhost.example.test", "http://localhost@example.test",
    "http://example.test@localhost", "http://localhost/path", "http://localhost?x=1",
    "http://localhost#fragment", "http://[::]", "http://localhost:99999",
  ]) {
    assert.throws(() => sessionConfig({ ...local, NEXTAUTH_URL: url }), /NEXTAUTH_URL/);
  }
});

test("HTTPS always selects secure cookies", () => {
  for (const flag of [undefined, "false", "true"]) {
    const env = { ...local, DOXIE_LOCAL_HTTP: flag, NEXTAUTH_URL: "https://example.test" };
    assert.equal(sessionConfig(env).secureCookie, true);
  }
});

test("invalid secrets all produce the same redacted error", () => {
  for (const value of [undefined, "", "  ", " ChAnGeMe ", "build-only", "your-secret-here",
    "replace_with_another_random_hex", "replace_with_" + crypto.randomUUID()]) {
    assert.throws(() => sessionConfig({ ...local, NEXTAUTH_SECRET: value }), {
      message: "NEXTAUTH_SECRET must be set to a generated secret, not a placeholder.",
    });
  }
});
