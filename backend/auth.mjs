import { json } from "./http.mjs";
import { currentPlan } from "./stripe.mjs";

export async function sha256hex(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, "0")).join("");
}

export async function handleAuth(request, env, url) {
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
