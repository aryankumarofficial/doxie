// Only run against disposable Compose data. This creates three users and a private note.
import assert from "node:assert/strict";

const mode = process.argv[2];
assert.ok(["http", "https"].includes(mode), "Specify the configured scheme: http or https");
const secure = mode === "https";
// Exercise the app behind the TLS boundary via loopback, never a remote server.
const base = "http://127.0.0.1:3000/api/";

async function signIn(name) {
  const email = name + crypto.randomUUID() + "@example.test";
  const password = crypto.randomUUID();
  const jar = new Map();

  async function request(path, body, expectedStatus = 200) {
    const form = body instanceof URLSearchParams;
    const res = await fetch(base + path, {
      redirect: "error",
      method: body ? "POST" : "GET",
      headers: {
        cookie: [...jar].map(([key, value]) => key + "=" + value).join("; "),
        "content-type": form ? "application/x-www-form-urlencoded" : "application/json",
      },
      body: form ? body : JSON.stringify(body),
    });
    assert.equal(res.status, expectedStatus, path);
    for (const entry of res.headers.getSetCookie()) {
      const [key, ...parts] = entry.split(";")[0].split("=");
      if (key.endsWith("next-auth.session-token")) {
        assert.ok(/; HttpOnly/i.test(entry));
        assert.equal(/; Secure/i.test(entry), secure);
        assert.equal(key.startsWith("__Secure-"), secure);
      }
      jar.set(key, parts.join("="));
    }
    return res.json();
  }

  const { user } = await request("register", { name, email, password }, 201);
  const { csrfToken } = await request("auth/csrf");
  await request("auth/callback/credentials", new URLSearchParams({
    email, password, csrfToken, json: "true",
  }));
  assert.ok(jar.has((secure ? "__Secure-" : "") + "next-auth.session-token"));
  assert.equal((await request("auth/session")).user.id, user.id);
  const notesPage = await fetch(new URL("/notes", base), {
    redirect: "manual",
    headers: { cookie: [...jar].map(([key, value]) => key + "=" + value).join("; ") },
  });
  assert.equal(notesPage.status, 200, "authenticated /notes");
  return { request, email, id: user.id };
}

const owner = await signIn("owner");
const reader = await signIn("reader");
const other = await signIn("other");
const { data: note } = await owner.request("notes", { title: "Session test", isPublic: false });
assert.equal(note.userId, owner.id);
const path = "notes/" + note.id;
await reader.request(path, undefined, 404);
const { note: shared } = await owner.request("notes/share", { noteId: note.id, emails: [reader.email] });
assert.deepEqual(shared.sharedWith, [reader.id]);
assert.equal(shared.isPublic, false);
assert.equal((await reader.request(path)).data.id, note.id);
await other.request(path, undefined, 404);
await reader.request("notes/share", { noteId: note.id, emails: [other.email] }, 404);
assert.equal((await owner.request(path)).data.id, note.id);
console.log("Passed sign-in, session cookie flags and private sharing for " + mode + " configuration.");
