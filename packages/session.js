// Shared by the API, NextAuth and the edge middleware. Keep this module edge-safe.
function sessionConfig(env = process.env) {
  const secret = env.NEXTAUTH_SECRET;
  const normalized = secret?.trim().toLowerCase().replace(/[\s_-]/g, "");
  if (!normalized || /^(changeme|replacewith.*|replaceme|your.*secret.*|secret|password|buildonly|placeholder|supersecret|nextauthsecret)$/.test(normalized)) {
    throw new Error("NEXTAUTH_SECRET must be set to a generated secret, not a placeholder.");
  }

  const raw = env.NEXTAUTH_URL;
  const invalidOrigin = "NEXTAUTH_URL must be an HTTPS origin or a loopback HTTP origin with DOXIE_LOCAL_HTTP=true.";
  if (!raw || !/^https?:\/\/[^/?#@\\\s]+\/?$/.test(raw) || !URL.canParse(raw)) {
    throw new Error(invalidOrigin);
  }

  const url = new URL(raw);
  const secureCookie = url.protocol === "https:";
  const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (!secureCookie && !(env.DOXIE_LOCAL_HTTP === "true" && loopback)) {
    throw new Error(invalidOrigin);
  }
  return { secret, secureCookie };
}

module.exports = { sessionConfig };
