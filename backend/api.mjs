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

  if (path === "/api/_site/events" && request.method === "POST") {
    let body = {};
    try {
      body = await request.json();
    } catch {
      return json({ error: "invalid_body" }, 400);
    }
    const events = Array.isArray(body.events) && body.events.length
      ? body.events
      : [body];
    const refused = new Set(["purchase", "refund", "checkout_started", "checkout_completed"]);
    if (events.some((event) => refused.has(String(event?.name || "")))) {
      return json({ error: "server_only_event" }, 400);
    }
    if (!env.DB) return json({ error: "storage_unavailable" }, 503);
    const createdAt = new Date().toISOString();
    const statements = [];
    for (const event of events) {
      const name = String(event?.name || "").trim();
      if (!name) continue;
      const eventPath = String(event?.path || event?.route || url.pathname).slice(0, 240);
      const props = event?.props && typeof event.props === "object" && !Array.isArray(event.props)
        ? event.props
        : {};
      const id = `evs_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
      statements.push(
        env.DB.prepare("INSERT INTO shipsite_events (id, name, path, props, created_at) VALUES (?, ?, ?, ?, ?)")
          .bind(id, name, eventPath, JSON.stringify(props), createdAt),
      );
    }
    if (statements.length) {
      try {
        await env.DB.batch(statements);
      } catch (error) {
        if (!String(error).includes('no such table: shipsite_events')) throw error;
        // Fresh database: initialize the event store before retrying the atomic batch.
        await env.DB.prepare('CREATE TABLE IF NOT EXISTS shipsite_events (id TEXT PRIMARY KEY, name TEXT NOT NULL, path TEXT NOT NULL, props TEXT NOT NULL, created_at TEXT NOT NULL)').run();
        await env.DB.batch(statements);
      }
    }
    return json({ ok: true, stored: statements.length });
  }

  return json({ error: "not_found" }, 404);
}
