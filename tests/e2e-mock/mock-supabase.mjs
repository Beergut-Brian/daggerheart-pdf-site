// A tiny stand-in for Supabase Auth, for the e2e-mock suite. Never talks to the network beyond localhost.
//   POST /auth/v1/otp      -> {} (429 for ratelimit@...)
//   POST /auth/v1/verify   -> a session for code 123456 or token_hash goodhash, else 403 otp_expired
//   GET  /auth/v1/user     -> the user
//   POST /auth/v1/logout   -> 204
//   GET  /__log, POST /__reset: what the page asked for
import { createServer } from "node:http";

const port = Number(process.env.MOCK_SUPABASE_PORT || 54399);
const log = [];
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const USER = { id: "11111111-1111-4111-8111-111111111111", aud: "authenticated", role: "authenticated", email: "player@example.com", app_metadata: {}, user_metadata: {}, created_at: "2026-12-06T00:00:00Z" };
function session() {
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const jwt = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: USER.id, email: USER.email, aud: "authenticated", role: "authenticated", exp })}.mock`;
  return { access_token: jwt, token_type: "bearer", expires_in: 3600, expires_at: exp, refresh_token: "mock-refresh", user: USER };
}

createServer((req, res) => {
  const origin = req.headers.origin || "*";
  res.setHeader("access-control-allow-origin", origin);
  res.setHeader("access-control-allow-credentials", "true");
  res.setHeader("access-control-allow-headers", "authorization,apikey,content-type,x-client-info,x-supabase-api-version");
  res.setHeader("access-control-allow-methods", "GET,POST,PUT,DELETE,OPTIONS");
  if (req.method === "OPTIONS") { res.writeHead(204).end(); return; }
  let raw = "";
  req.on("data", (d) => (raw += d));
  req.on("end", () => {
    const url = new URL(req.url, "http://x");
    let body = {};
    try { body = raw ? JSON.parse(raw) : {}; } catch { /* not JSON */ }
    const send = (code, o) => { res.writeHead(code, { "content-type": "application/json" }); res.end(o === undefined ? "" : JSON.stringify(o)); };
    if (url.pathname === "/__log") return send(200, log);
    if (url.pathname === "/__reset") { log.length = 0; return send(200, {}); }
    log.push({ method: req.method, path: url.pathname, body: { ...body, code_challenge: undefined } });
    if (url.pathname === "/auth/v1/otp") {
      if (String(body.email).startsWith("ratelimit@")) return send(429, { code: "over_email_send_rate_limit", error_code: "over_email_send_rate_limit", msg: "email rate limit exceeded" });
      return send(200, {});
    }
    if (url.pathname === "/auth/v1/verify") {
      if (body.token === "123456" || body.token_hash === "goodhash") return send(200, session());
      return send(403, { code: 403, error_code: "otp_expired", msg: "Token has expired or is invalid" });
    }
    if (url.pathname === "/auth/v1/user") return send(200, USER);
    if (url.pathname === "/auth/v1/token") return send(200, session());
    if (url.pathname === "/auth/v1/logout") return send(204);
    return send(404, { msg: "mock: not found" });
  });
}).listen(port, "127.0.0.1", () => console.log(`mock supabase on ${port}`));
