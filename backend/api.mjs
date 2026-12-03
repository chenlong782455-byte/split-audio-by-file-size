const COOKIE = "shipsite_session";

export function json(body, status = 200, extra = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...extra },
  });
}

export function htmlPage(title, body) {
  return new Response(
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title></head><body><main><h1>${title}</h1><p>${body}</p><p><a href="/">Back to the splitter</a></p></main></body></html>`,
    { status: 200, headers: { "content-type": "text/html; charset=utf-8" } },
  );
}

function wantsHtml(request) {
  const accept = request.headers.get("accept") || "";
  return accept.includes("text/html");
}

export async function handleApi(request, env) {
  const url = new URL(request.url);
  const path = url.pathname;
  if (!path.startsWith("/api/")) return null;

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
    if (!email || !message || !email.includes("@")) return json({ error: "invalid_contact" }, 400);
    if (!env.DB) return json({ error: "storage_unavailable" }, 503);
    const id = crypto.randomUUID();
    await env.DB.prepare("INSERT INTO contacts (id, email, message, created_at) VALUES (?, ?, ?, ?)").bind(id, email, message, new Date().toISOString()).run();
    return json({ ok: true, id });
  }

  if (path === "/api/_site/events" && request.method === "POST") {
    return json({ ok: true });
  }

  return json({ error: "not_found" }, 404);
}
