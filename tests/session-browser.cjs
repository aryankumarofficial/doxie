// Run against a disposable production Compose build on localhost (creates a user).
// npm install --prefix tests --no-save --package-lock=false playwright-core
// node tests/node_modules/playwright-core/cli.js install chromium
// node tests/session-browser.cjs
const assert = require("node:assert/strict");
const { chromium } = require("playwright-core");

const baseURL = "http://localhost:3000";
const user = {
  name: "SessionTester",
  email: crypto.randomUUID() + "@example.test",
  password: crypto.randomUUID(),
};

async function run(page) {
  const { request } = page;
  const myNotes = page.getByRole("link", { name: "My Notes", exact: true });
  const account = page.getByText(user.name, { exact: true }).first();
  const login = page.locator('a[href="/login"]:not(footer *)');

  async function checkSession(signedIn) {
    await (signedIn ? account : login).waitFor();
    assert.equal(await myNotes.isVisible(), signedIn);
    const session = await request.get("/api/auth/session");
    assert.equal(session.status(), 200);
    assert.equal((await session.json()).user?.email, signedIn ? user.email : undefined);
    for (const path of ["/notes", "/notes/new"]) {
      const response = await request.get(path, { maxRedirects: 0 });
      assert.equal(response.status(), signedIn ? 200 : 307, path);
    }
  }

  async function signIn(destination) {
    await page.locator("#email").fill(user.email);
    await page.locator("#password").fill(user.password);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await page.waitForURL(destination);
    await checkSession(true);
  }

  assert.equal((await request.post("/api/register", { data: user })).status(), 201);

  // Put the signed-out redirect in the App Router cache before signing in.
  const prefetch = page.waitForResponse(response =>
    new URL(response.url()).pathname === "/notes" && response.status() === 307
  );
  await page.goto("/login");
  await page.getByRole("link", { name: "My Dashboard" }).scrollIntoViewIfNeeded();
  await prefetch;
  await checkSession(false);
  await signIn("/");
  await myNotes.click();
  await page.waitForURL("/notes");
  await page.reload();
  await page.getByRole("heading", { name: "All Notes", exact: true }).first().waitFor();
  await checkSession(true);

  // End the session outside React so the mounted header still has the old user.
  await page.goto("/");
  await account.waitFor();
  const { csrfToken } = await (await request.get("/api/auth/csrf")).json();
  const result = await request.post("/api/auth/signout", { form: { csrfToken, json: "true" } });
  assert.equal(result.status(), 200);
  await myNotes.click();
  await page.waitForURL("/login?callbackUrl=%2Fnotes&reason=unauthenticated");
  await checkSession(false);
  await signIn("/notes");

  await account.hover();
  await page.getByRole("button", { name: "Logout" }).click();
  await page.waitForURL("/login");
  await checkSession(false);
  console.log("Passed cached redirect, session loss, callback and logout checks.");
}

(async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ baseURL, viewport: { width: 1440, height: 960 } });
    page.setDefaultTimeout(15000);
    await run(page);
  } finally {
    await browser.close();
  }
})();
