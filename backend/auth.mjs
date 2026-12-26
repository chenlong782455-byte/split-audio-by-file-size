import { json } from "./http.mjs";
import { currentPlan } from "./stripe.mjs";

function browserNavigation(request) {
  const mode = request.headers.get("Sec-Fetch-Mode");
  if (mode === "navigate" || mode === "nested-navigate") return true;
  if (mode) return false;
  if (request.headers.get("X-Requested-With") === "fetch") return false;
  return request.headers.get("Accept")?.includes("text/html") === true;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "\"": "&quot;",
    "'": "&#39;",
  })[char]);
}

/**
 * Google start only when the broker is not bound (the kit owns the route once it is).
 * A browser click gets a page that says sign-in is not set up yet. A fetch gets 409 JSON, never 404.
 */
export function googleStart(request, env, url) {
  const configured = Boolean(env.SHIPSITE_AUTH_BROKER && env.SHIPSITE_AUTH_BROKER_KEY);
  if (configured) return null;
  if (browserNavigation(request)) {
    const returnTo = url.searchParams.get("returnTo") || "/";
    const back = returnTo.startsWith("/") && !returnTo.startsWith("//") ? returnTo : "/";
    const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Sign-in is not set up yet</title>
<style>
  body{margin:0;font:18px/1.5 Georgia,serif;background:#f6efe6;color:#301321}
  main{max-width:40rem;margin:4rem auto;padding:0 1.25rem}
  a{color:#8a2f4b}
</style>
</head>
<body>
<main>
  <h1>Sign-in is not set up yet</h1>
  <p>Google sign-in is not connected on this site yet. You can keep splitting recordings without an account.</p>
  <p><a href="${escapeHtml(back)}">Back to the splitter</a></p>
</main>
</body>
</html>`;
    return new Response(html, {
      status: 200,
      headers: {
        "content-type": "text/html; charset=utf-8",
        "cache-control": "no-store",
        "x-robots-tag": "noindex, nofollow",
      },
    });
  }
  return json({ error: "google_auth_not_configured", sign_in_ready: false }, 409);
}

export async function sha256hex(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, "0")).join("");
}

export async function handleAuth(request, env, url) {
  if (url.pathname === "/api/auth/config" && request.method === "GET") {
    const signInReady = Boolean(env.SHIPSITE_AUTH_BROKER && env.SHIPSITE_AUTH_BROKER_KEY);
    return json({ sign_in_ready: signInReady });
  }
  if (url.pathname === "/api/auth/google/start" && request.method === "GET") {
    return googleStart(request, env, url);
  }
  const logout = url.pathname === "/api/auth/logout" && ["POST", "GET"].includes(request.method);
  if (!logout && !(url.pathname === "/api/auth/me" && request.method === "GET")) return null;
  const token = request.headers.get("cookie")?.match(/(?:^|;\s*)shipsite_session=([^;]+)/)?.[1];
  const hash = token && await sha256hex(token);
  if (logout) {
    const headers = new Headers({ "Cache-Control": "no-store" });
    const clear = `=; Path=/; SameSite=Lax; Max-Age=0${url.protocol === "https:" ? "; Secure" : ""}`;
    headers.append("Set-Cookie", `shipsite_session${clear}; HttpOnly`);
    headers.append("Set-Cookie", `shipsite_session_hint${clear}`);
    try {
      if (hash) await env.DB.prepare("DELETE FROM shipsite_sessions WHERE token_hash = ?").bind(hash).run();
    } catch {
      return Response.json({ ok: false }, { status: 503, headers });
    }
    const mode = request.headers.get("Sec-Fetch-Mode");
    if (mode === "navigate" || (!mode && request.headers.get("X-Requested-With") !== "fetch" && request.headers.get("Accept")?.includes("text/html"))) {
      headers.set("Location", "/");
      return new Response(null, { status: 303, headers });
    }
    return Response.json({ ok: true }, { headers });
  }
  const row = hash && env.DB && await env.DB.prepare(
    "SELECT user_sub, user_email, expires_at FROM shipsite_sessions WHERE token_hash = ? LIMIT 1",
  ).bind(hash).first();
  if (!row || !(Date.parse(row.expires_at) > Date.now())) return json({ signedIn: false }, 401);
  let profile;
  try {
    profile = await env.DB.prepare(`SELECT name, picture FROM shipsite_auth_identities
      WHERE user_sub=? ORDER BY updated_at_ms DESC LIMIT 1`).bind(row.user_sub).first();
  } catch (error) {
    // Sessions issued before the bridge have no identity table.
    if (!/no such table: shipsite_auth_identities/.test(error.message)) throw error;
  }
  const user = { email: row.user_email, name: profile?.name ?? null, picture: profile?.picture ?? null };
  const plan = await currentPlan(env, row.user_sub);
  return json({ signedIn: true, user, plan, subscription: plan !== "free" });
}
