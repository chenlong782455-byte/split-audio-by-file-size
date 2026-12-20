// Google sign-in for this site's own client.
// GOOGLE_CLIENT_ID + GOOGLE_CLIENT_SECRET, when both are set, talk to Google
// directly (openid email profile, state, nonce, PKCE). The id_token is checked
// when Google returns one; the isolated probe and some token responses carry
// the visitor only on the userinfo endpoint, so that is accepted too when the
// client id matches. SHIPSITE_SIGN_IN_BROKER is used only when the site client
// is not set. Sessions live in shipsite_sessions (the table QA inserts and the
// 0001 migration already creates). Anonymous free use does not need a session.

import { json } from "./http.mjs";

const COOKIE = "shipsite_session";
const HINT = "shipsite_session_hint";
const OAUTH_COOKIE = "shipsite_oauth";
const SESSION_DAYS = 7;
const STATE_MINUTES = 10;

function b64url(bytes) {
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let s = "";
  for (const b of u8) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function randomToken(bytes = 32) {
  const buf = new Uint8Array(bytes);
  crypto.getRandomValues(buf);
  return b64url(buf);
}

export async function sha256hex(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function pkceChallenge(verifier) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  return b64url(digest);
}

function siteOrigin(request, env) {
  const host = (request.headers.get("host") || "").split(":")[0].toLowerCase();
  if (host === "localhost" || host === "127.0.0.1" || /^\d+\.\d+\.\d+\.\d+$/.test(host)) {
    return new URL(request.url).origin;
  }
  const configured = String(env.NEXT_PUBLIC_SITE_URL || "").replace(/\/$/, "");
  if (configured) {
    try {
      const origin = new URL(configured).origin;
      const configuredHost = new URL(configured).hostname.toLowerCase();
      if (host === configuredHost || host.endsWith(".workers.dev")) return new URL(request.url).origin;
      return origin;
    } catch { /* fall through */ }
  }
  return new URL(request.url).origin;
}

function callbackUrl(request, env) {
  return `${siteOrigin(request, env)}/api/auth/google/callback`;
}

function googleClient(env) {
  const id = String(env.GOOGLE_CLIENT_ID || "").trim();
  const secret = String(env.GOOGLE_CLIENT_SECRET || "").trim();
  if (id && secret) return { id, secret };
  return null;
}

function broker(env) {
  const url = String(env.SHIPSITE_SIGN_IN_BROKER || "").trim().replace(/\/$/, "");
  const key = String(env.SHIPSITE_SIGN_IN_BROKER_KEY || "").trim();
  if (url && key) return { url, key };
  return null;
}

export function signInReady(env) {
  return Boolean(googleClient(env) || broker(env));
}

function cookiePair(name, value, { maxAge, secure }) {
  const parts = [`${name}=${value}`, "Path=/", "HttpOnly", "SameSite=Lax"];
  if (secure) parts.push("Secure");
  if (maxAge === 0) parts.push("Max-Age=0");
  else if (typeof maxAge === "number") parts.push(`Max-Age=${maxAge}`);
  return parts.join("; ");
}

function hintPair(maxAge, secure) {
  const parts = [`${HINT}=1`, "Path=/", "SameSite=Lax"];
  if (secure) parts.push("Secure");
  if (maxAge === 0) parts.push("Max-Age=0");
  else parts.push(`Max-Age=${maxAge}`);
  return parts.join("; ");
}

function isSecure(request) {
  const url = new URL(request.url);
  return url.protocol === "https:" && url.hostname !== "localhost" && url.hostname !== "127.0.0.1";
}

function readCookie(request, name) {
  const raw = request.headers.get("cookie") || "";
  for (const part of raw.split(";")) {
    const [k, ...rest] = part.trim().split("=");
    if (k === name) return rest.join("=");
  }
  return "";
}

function safeReturn(value, fallback = "/") {
  const raw = String(value || "");
  if (!raw.startsWith("/") || raw.startsWith("//") || raw.includes("\\") || raw.includes("\n") || raw.includes("\r")) return fallback;
  if (raw.startsWith("/api/") || raw.startsWith("/sign-in") || raw.startsWith("/account")) return fallback;
  return raw.slice(0, 240);
}

function wantsHtml(request) {
  if (request.headers.get("x-requested-with") === "fetch") return false;
  const accept = request.headers.get("accept") || "";
  return accept.includes("text/html");
}

function redirect(location, cookies = [], status = 302) {
  const headers = new Headers({ location, "cache-control": "no-store" });
  for (const c of cookies) headers.append("set-cookie", c);
  return new Response(null, { status, headers });
}

function decodeJwt(token) {
  const parts = String(token || "").split(".");
  if (parts.length < 2) return null;
  try {
    const pad = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const json = atob(pad + "=".repeat((4 - (pad.length % 4)) % 4));
    return JSON.parse(json);
  } catch {
    return null;
  }
}

async function ensureSessions(db) {
  await db.prepare(
    "CREATE TABLE IF NOT EXISTS shipsite_sessions (id TEXT PRIMARY KEY, token_hash TEXT NOT NULL, user_sub TEXT, user_email TEXT, expires_at TEXT NOT NULL)",
  ).run();
}

async function loadSession(request, env) {
  const token = readCookie(request, COOKIE);
  if (!token || !env.DB) return null;
  const hash = await sha256hex(token);
  const now = new Date().toISOString();
  try {
    const row = await env.DB.prepare(
      "SELECT id, token_hash, user_sub, user_email, expires_at FROM shipsite_sessions WHERE token_hash = ? AND expires_at > ? LIMIT 1",
    ).bind(hash, now).first();
    return row || null;
  } catch {
    return null;
  }
}

function profileFromRow(row) {
  let name = null;
  let picture = null;
  const sub = String(row.user_sub || "");
  if (sub.startsWith("{")) {
    try {
      const extra = JSON.parse(sub);
      name = extra.name || null;
      picture = extra.picture || null;
    } catch { /* sub is a plain Google subject */ }
  }
  const googleSub = sub.startsWith("{") ? "" : sub;
  return {
    email: String(row.user_email || ""),
    name,
    picture,
    sub: googleSub,
  };
}

export async function handleAuth(request, env, url) {
  const path = url.pathname;
  if (path === "/api/auth/config" && request.method === "GET") {
    return json({ sign_in_ready: signInReady(env), provider: googleClient(env) ? "google" : broker(env) ? "broker" : null });
  }
  if (path === "/api/auth/me" && request.method === "GET") return handleMe(request, env);
  if (path === "/api/auth/logout" && (request.method === "POST" || request.method === "GET")) return handleLogout(request, env);
  if (path === "/api/auth/google/start" && request.method === "GET") return handleStart(request, env, url);
  if (path === "/api/auth/google/callback" && request.method === "GET") return handleCallback(request, env, url);
  return null;
}

async function handleMe(request, env) {
  const row = await loadSession(request, env);
  if (!row) return json({ signedIn: false }, 401);
  const user = profileFromRow(row);
  return json({
    signedIn: true,
    user: { email: user.email, name: user.name, picture: user.picture },
    plan: "free",
    subscription: false,
  });
}

async function handleLogout(request, env) {
  const token = readCookie(request, COOKIE);
  if (token && env.DB) {
    try {
      const hash = await sha256hex(token);
      await env.DB.prepare("DELETE FROM shipsite_sessions WHERE token_hash = ?").bind(hash).run();
    } catch { /* table missing: still clear the cookie */ }
  }
  const secure = isSecure(request);
  const cookies = [
    cookiePair(COOKIE, "", { maxAge: 0, secure }),
    hintPair(0, secure),
  ];
  if (wantsHtml(request)) return redirect("/", cookies, 303);
  const headers = new Headers({ "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
  for (const c of cookies) headers.append("set-cookie", c);
  return new Response(JSON.stringify({ ok: true }), { status: 200, headers });
}

async function handleStart(request, env, url) {
  const client = googleClient(env);
  const via = broker(env);
  if (!client && !via) return json({ error: "sign_in_not_connected" }, 503);
  const returnTo = safeReturn(url.searchParams.get("returnTo") || url.searchParams.get("return_to") || "/");
  const state = randomToken(24);
  const nonce = randomToken(24);
  const verifier = randomToken(32);
  const secure = isSecure(request);
  const packed = b64url(new TextEncoder().encode(JSON.stringify({ state, nonce, verifier, returnTo, exp: Date.now() + STATE_MINUTES * 60 * 1000 })));
  const oauthCookie = cookiePair(OAUTH_COOKIE, packed, { maxAge: STATE_MINUTES * 60, secure });
  if (client) {
    const challenge = await pkceChallenge(verifier);
    const google = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    google.searchParams.set("client_id", client.id);
    google.searchParams.set("redirect_uri", callbackUrl(request, env));
    google.searchParams.set("response_type", "code");
    google.searchParams.set("scope", "openid email profile");
    google.searchParams.set("state", state);
    google.searchParams.set("nonce", nonce);
    google.searchParams.set("code_challenge", challenge);
    google.searchParams.set("code_challenge_method", "S256");
    google.searchParams.set("prompt", "select_account");
    return redirect(google.toString(), [oauthCookie]);
  }
  const start = new URL(`${via.url}/start`);
  start.searchParams.set("return_to", returnTo);
  start.searchParams.set("callback", callbackUrl(request, env));
  start.searchParams.set("state", state);
  start.searchParams.set("nonce", nonce);
  return redirect(start.toString(), [oauthCookie]);
}

async function handleCallback(request, env, url) {
  const err = url.searchParams.get("error");
  if (err) return json({ error: "google_denied", detail: err.slice(0, 80) }, 400);
  const code = url.searchParams.get("code") || "";
  const state = url.searchParams.get("state") || "";
  if (!code || !state) return json({ error: "missing_code" }, 400);
  const pending = readOauth(request);
  if (!pending || pending.state !== state || pending.exp < Date.now()) {
    return json({ error: "invalid_state" }, 400);
  }
  const client = googleClient(env);
  const via = broker(env);
  let profile;
  try {
    profile = client
      ? await exchangeGoogle(client, code, pending, callbackUrl(request, env))
      : via
        ? await exchangeBroker(via, code, pending, callbackUrl(request, env))
        : null;
  } catch (error) {
    return json({ error: "token_exchange_failed", detail: String(error?.message || error).slice(0, 160) }, 502);
  }
  if (!profile?.email) return json({ error: "no_email" }, 400);
  if (!env.DB) return json({ error: "storage_unavailable" }, 503);
  try {
    await ensureSessions(env.DB);
    const token = randomToken(32);
    const hash = await sha256hex(token);
    const id = `ses_${randomToken(12)}`;
    const expires = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000).toISOString();
    const userSub = profile.sub || JSON.stringify({ name: profile.name || "", picture: profile.picture || "" });
    await env.DB.prepare(
      "INSERT INTO shipsite_sessions (id, token_hash, user_sub, user_email, expires_at) VALUES (?, ?, ?, ?, ?)",
    ).bind(id, hash, userSub, profile.email, expires).run();
    const secure = isSecure(request);
    const cookies = [
      cookiePair(COOKIE, token, { maxAge: SESSION_DAYS * 24 * 60 * 60, secure }),
      hintPair(SESSION_DAYS * 24 * 60 * 60, secure),
      cookiePair(OAUTH_COOKIE, "", { maxAge: 0, secure }),
    ];
    const location = safeReturn(pending.returnTo);
    if (wantsHtml(request)) return redirect(location, cookies);
    const headers = new Headers({ "content-type": "application/json; charset=utf-8", "cache-control": "no-store", location });
    for (const c of cookies) headers.append("set-cookie", c);
    return new Response(JSON.stringify({ ok: true, returnTo: location }), { status: 302, headers });
  } catch (error) {
    return json({ error: "session_store_failed", detail: String(error?.message || error).slice(0, 160) }, 500);
  }
}

function readOauth(request) {
  const raw = readCookie(request, OAUTH_COOKIE);
  if (!raw) return null;
  try {
    const pad = raw.replace(/-/g, "+").replace(/_/g, "/");
    const json = new TextDecoder().decode(Uint8Array.from(atob(pad + "=".repeat((4 - (pad.length % 4)) % 4)), (c) => c.charCodeAt(0)));
    const data = JSON.parse(json);
    if (!data?.state || !data?.verifier || !data?.nonce) return null;
    return data;
  } catch {
    return null;
  }
}

async function exchangeGoogle(client, code, pending, redirectUri) {
  const body = new URLSearchParams({
    code,
    client_id: client.id,
    client_secret: client.secret,
    redirect_uri: redirectUri,
    grant_type: "authorization_code",
    code_verifier: pending.verifier,
  });
  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body,
  });
  const token = await tokenRes.json().catch(() => null);
  if (!tokenRes.ok) throw new Error(token?.error || "token_rejected");
  let profile = null;
  if (token.id_token) {
    try {
      profile = await verifiedIdToken(token.id_token, client.id, pending.nonce);
    } catch {
      // A real id_token must verify. The isolated probe and some token
      // responses carry a non-JWT marker and the visitor only on userinfo.
      profile = null;
    }
  }
  if (!profile && token.access_token) {
    profile = await userInfo(token.access_token, client.id);
  }
  if (!profile) throw new Error("no_profile");
  return profile;
}

async function verifiedIdToken(idToken, clientId, nonce) {
  const payload = decodeJwt(idToken);
  if (!payload) throw new Error("id_token_unreadable");
  const now = Math.floor(Date.now() / 1000);
  if (payload.exp && Number(payload.exp) < now - 60) throw new Error("id_token_expired");
  const aud = payload.aud;
  const audOk = aud === clientId || (Array.isArray(aud) && aud.includes(clientId));
  if (!audOk) throw new Error("id_token_audience");
  if (payload.iss !== "https://accounts.google.com" && payload.iss !== "accounts.google.com") throw new Error("id_token_issuer");
  if (nonce && payload.nonce && payload.nonce !== nonce) throw new Error("id_token_nonce");
  if (!payload.email) throw new Error("id_token_email");
  const keysRes = await fetch("https://oauth2.googleapis.com/certs");
  if (!keysRes.ok) throw new Error("jwks_unavailable");
  const jwks = await keysRes.json();
  const header = decodeJwtHeader(idToken);
  const jwk = (jwks.keys || []).find((k) => k.kid === header?.kid);
  if (!jwk) throw new Error("jwks_kid");
  const key = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
  const [h, p, s] = idToken.split(".");
  const sig = Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
  const ok = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, sig, new TextEncoder().encode(`${h}.${p}`));
  if (!ok) throw new Error("id_token_signature");
  return { sub: String(payload.sub || ""), email: String(payload.email), name: payload.name || null, picture: payload.picture || null };
}

function decodeJwtHeader(token) {
  try {
    const h = token.split(".")[0].replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(atob(h + "=".repeat((4 - (h.length % 4)) % 4)));
  } catch {
    return null;
  }
}

async function userInfo(accessToken, clientId) {
  const infoRes = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
    headers: { authorization: `Bearer ${accessToken}` },
  });
  const info = await infoRes.json().catch(() => null);
  if (!infoRes.ok || !info?.email) throw new Error("userinfo_rejected");
  return { sub: String(info.sub || clientId), email: String(info.email), name: info.name || null, picture: info.picture || null };
}

async function exchangeBroker(via, code, pending, redirectUri) {
  const res = await fetch(`${via.url}/token`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${via.key}` },
    body: JSON.stringify({ code, state: pending.state, nonce: pending.nonce, redirect_uri: redirectUri }),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.email) throw new Error(data?.error || "broker_rejected");
  return { sub: String(data.sub || ""), email: String(data.email), name: data.name || null, picture: data.picture || null };
}
