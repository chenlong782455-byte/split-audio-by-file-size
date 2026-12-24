import { webhook } from "./stripe.mjs";
import { handleAuth } from "./auth.mjs";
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
    return json({ ready: false, keysBound: false, mode: "setup", project: env.SHIPSITE_PROJECT_ID, products: [] });
  }
  if (path === "/api/batch/authorize" && request.method === "POST") {
    return json({ allowed: false, reason: "batch_requires_plan" }, 402);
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
