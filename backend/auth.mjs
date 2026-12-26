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

async function sessionHash(request) {
  const token = request.headers.get("cookie")?.match(/(?:^|;\s*)shipsite_session=([^;]+)/)?.[1];
  return  token && await sha256hex(token);
}

export async function readSession(request, env) {
  const hash = await sessionHash(request);
  const row = hash && env.DB && await env.DB.prepare(
    "SELECT user_sub, user_email, expires_at FROM shipsite_sessions WHERE token_hash = ? LIMIT 1",
  ).bind(hash).first();
  const expiry = Number(row?.expires_at) || Date.parse(row?.expires_at);
  return row?.user_sub && (expiry < 1e12 ? expiry * 1000 : expiry) > Date.now() ? row : null;
}

export async function handleAuth(request, env, url) {
  if (request.method === "GET" && directReady(env) && ["/api/auth/google/start", "/api/auth/google/callback"].includes(url.pathname)) return googleLogin(request, env, url);
  if (url.pathname === "/api/auth/config" && request.method === "GET") {
    const signInReady = directReady(env) || Boolean(env.SHIPSITE_AUTH_BROKER && env.SHIPSITE_AUTH_BROKER_KEY);
    return json({ sign_in_ready: signInReady });
  }
  if (url.pathname === "/api/auth/google/start" && request.method === "GET") {
    return googleStart(request, env, url);
  }
  const logout = url.pathname === "/api/auth/logout" && ["POST", "GET"].includes(request.method);
  if (!logout && !(url.pathname === "/api/auth/me" && request.method === "GET")) return null;
  if (logout) {
    const hash = await sessionHash(request);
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
  const row = await readSession(request, env);
  if (!row) return json({ signedIn: false }, 401);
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

const directReady = env => Boolean(env.DB && env.GOOGLE_CLIENT_ID?.trim() && env.GOOGLE_CLIENT_SECRET?.trim());
async function googleLogin(request,env,url) {
  const encode = bytes => btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replaceAll('=','');
  const random = () => encode(crypto.getRandomValues(new Uint8Array(32)));
  const cookie = (name,value,seconds) => `${name}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${seconds}`;
  const redirect = (location,cookies) => {
    const headers = new Headers({location,'cache-control':'no-store'});
    for (const v of cookies) headers.append('set-cookie',v);
    return new Response(null,{status:302,headers});
  };
  const redirect_uri = url.origin + '/api/auth/google/callback';
  const client_id = env.GOOGLE_CLIENT_ID.trim();
  const params = url.searchParams;
  if (url.pathname.endsWith('/start')) {
    const state = random(), verifier = random(), nonce = random();
    const code_challenge = encode(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier))));
    const next = params.get('returnTo') || '/';
    const pending = encodeURIComponent(JSON.stringify({state,verifier,nonce,next:next.length<800?next:'/',until:Date.now()+600000}));
    const query = new URLSearchParams({client_id,redirect_uri,state,nonce,response_type:'code',scope:'openid email profile',code_challenge,code_challenge_method:'S256'});
    return redirect('https://accounts.google.com/o/oauth2/v2/auth?'+query,[cookie('__Host-oauth',pending,600)]);
  }
  const invalid = () => json({error:'invalid_sign_in'},400);
  try {
    const raw = request.headers.get('cookie')?.match(/(?:^|;\s*)__Host-oauth=([^;]+)/)?.[1];
    if (!raw || !params.get('code')) return invalid();
    const pending = JSON.parse(decodeURIComponent(raw));
    if (!pending.state || pending.state!==params.get('state') || !(pending.until>Date.now())) return invalid();
    const target = new URL(pending.next,url.origin);
    if (target.origin!==url.origin || target.username || target.password) return invalid();
    const response = await fetch('https://oauth2.googleapis.com/token', {method:'POST',redirect: 'manual',body:new URLSearchParams({client_id,redirect_uri,client_secret:env.GOOGLE_CLIENT_SECRET.trim(),code:params.get('code'),code_verifier:pending.verifier,grant_type:'authorization_code'})});
    if (!response.ok) return invalid();
    const {id_token} = await response.json();
    const p = JSON.parse(atob(id_token.split('.')[1].replaceAll('-','+').replaceAll('_','/')));
    if (!['accounts.google.com','https://accounts.google.com'].includes(p.iss) || p.aud!==client_id || !(p.exp*1000>Date.now()) || !pending.nonce || p.nonce!==pending.nonce || !p.sub || !p.email || p.email_verified!==true) return invalid();
    const token = random(), ttl = 604800;
    await env.DB.prepare('INSERT INTO shipsite_sessions (id, token_hash, user_sub, user_email, expires_at) VALUES (?,?,?,?,?)').bind(crypto.randomUUID(),await sha256hex(token),p.sub,p.email,new Date(Date.now()+ttl*1000).toISOString()).run();
    return redirect(target.href,[cookie('__Host-oauth','',0),cookie('shipsite_session',token,ttl),`shipsite_session_hint=1; Path=/; Secure; SameSite=Lax; Max-Age=${ttl}`]);
  } catch { return invalid(); }
}
