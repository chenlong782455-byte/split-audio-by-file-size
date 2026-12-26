import { catalog, openPortal, startPayment, refreshPayment, currentPlan } from "./stripe.mjs";
import { webhook } from "./stripe.mjs";
import { handleAuth, sha256hex } from "./auth.mjs";
import { handleEvents, recordCheckoutCompleted } from "./events.mjs";

export { recordCheckoutCompleted };
import { json } from "./http.mjs";

export { json };

export function htmlPage(title, body) {
  return new Response(
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title></head><body><main><h1>${title}</h1><p>${body}</p><p><a href="/">Back to the splitter</a></p></main></body></html>`,
    { status: 200, headers: { "content-type": "text/html; charset=utf-8" } },
  );
}

export async function handleApi(request, env) {
  const url = new URL(request.url);
  const path = url.pathname;
  if (!path.startsWith("/api/")) return null;

  if (path === "/api/pay/webhook" && request.method === "POST") return webhook(request, env);
  if (path === "/api/pay/status" && request.method === "GET") {
    return json(catalog(env).status);
  }
  const portal = path === "/api/pay/portal";
  if (portal && request.method !== "GET") return new Response(null, {status:405, headers:{Allow:"GET"}});
  if (portal || ["/api/pay/checkout", "/api/pay/return", "/api/pay/plan", "/api/batch/authorize"].includes(path)) {
    const {status,prices} = catalog(env);
    const token = request.headers.get('cookie')?.match(/(?:^|;\s*)shipsite_session=([A-Za-z0-9_-]{16,128})(?:;|$)/)?.[1];
    const row = token && await env.DB.prepare('SELECT user_sub,user_email,expires_at FROM shipsite_sessions WHERE token_hash=?').bind(await sha256hex(token)).first();
    const expiry = Number(row?.expires_at) || Date.parse(row?.expires_at);
    if (!row || !((expiry < 1e12 ? expiry*1000 : expiry)>Date.now())) {
      if(portal || path==='/api/pay/checkout' || path==='/api/pay/return') return Response.redirect(url.origin+'/api/auth/google/start?returnTo='+encodeURIComponent(path+url.search),303);
      return path==='/api/pay/plan' ? json({plan:'free'}) : json({allowed:false,reason:'batch_requires_plan'},402);
    }
    const buyer = row.user_sub;
    const origin = url.origin;
    if (portal) return openPortal(env, buyer, origin);
    if(path==='/api/pay/checkout') {
      if(!status.ready) return json({error:'payments_unavailable'},503);
      return startPayment(env,buyer,row.user_email,url.searchParams.get('plan'),origin,prices);
    }
    if(path==='/api/pay/return' || path==='/api/pay/plan') {
      if(status.ready) await refreshPayment(env,buyer,url.searchParams.get('session')).catch(()=>{});
      if(path==='/api/pay/return') return Response.redirect(origin+'/',303);
      return json({plan:await currentPlan(env,buyer)});
    }
    const plan = await currentPlan(env,buyer);
    if(plan==='free') return json({allowed:false,reason:'batch_requires_plan'},402);
    if(request.method!=='POST' || request.headers.get('origin')!==url.origin) return json({allowed:false},403);
    const count = (await request.json().catch(()=>null))?.count;
    const studio = plan.startsWith('studio');
    if(!Number.isInteger(count)||count<2||count>(studio?20:5)) return json({allowed:false},400);
    const result = await env.DB.prepare(`INSERT INTO batch_usage(buyer,month,files) VALUES(?,strftime('%Y-%m','now'),?)
      ON CONFLICT(buyer,month) DO UPDATE SET files=files+excluded.files WHERE files+excluded.files<=?`).bind(buyer,count,studio?160:40).run();
    return json({allowed:result.meta.changes===1},result.meta.changes?200:429);
  }

  if (path === "/api/_site/contact" && request.method === "POST") {
    let payload = {};
    const type = request.headers.get("content-type") || "";
    try {
      if (type.includes("application/json")) payload = await request.json();
      else payload = Object.fromEntries(await request.formData());
    } catch {
      return json({ error: "invalid_body" }, 400);
    }
    const email = String(payload.email || "").trim();
    const message = String(payload.message || "").trim();
    const name = String(payload.name || "").trim();
    if (!email || !message || !email.includes("@")) return json({ error: "invalid_contact" }, 400);
    if (!env.DB) return json({ error: "storage_unavailable" }, 503);
    const id = `msg_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
    const pagePath = String(payload.path || "/contact/").slice(0, 240);
    const createdAt = new Date().toISOString();
    await env.DB.prepare("INSERT INTO shipsite_contact_messages (id, path, payload, created_at) VALUES (?, ?, ?, ?)").bind(
      id,
      pagePath,
      JSON.stringify({ name, email, message }),
      createdAt,
    ).run();
    return json({ ok: true, id });
  }

  if (path.startsWith("/api/auth/")) {
    const auth = await handleAuth(request, env, url);
    if (auth) return auth;
  }

  const events = await handleEvents(request, env);
  if (events) return events;

  return json({ error: "not_found" }, 404);
}
