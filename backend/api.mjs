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

  if (path === "/api/auth/config" && request.method === "GET") {
    return json({ sign_in_ready: false });
  }

  if (path === "/api/auth/google/start" && request.method === "GET") {
    if (wantsHtml(request)) {
      return new Response(null, { status: 302, headers: { Location: "/sign-in/" } });
    }
    return json({ error: "google_auth_not_configured" }, 409);
  }

  if (path === "/api/auth/google/callback" && request.method === "GET") {
    return json({ error: "google_auth_not_configured" }, 409);
  }

  if (path === "/api/auth/me" && request.method === "GET") {
    return json({ signedIn: false });
  }

  if (path === "/api/auth/logout" && request.method === "POST") {
    return json({ ok: true }, 200, { "set-cookie": `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0` });
  }

  if (path === "/api/pay/plan" && request.method === "GET") {
    return json({
      plans: [
        { id: "free", price_usd: 0, recordings_per_run: 1, files_per_month: 0, saved_presets: 0 },
        { id: "batch", price_usd: 9, recordings_per_run: 20, files_per_month: 200, saved_presets: 5 },
        { id: "studio", price_usd: 24, recordings_per_run: 100, files_per_month: 1000, saved_presets: 25 },
      ],
      public_sales: false,
    });
  }

  if (path === "/api/pay/checkout" && request.method === "GET") {
    if (wantsHtml(request)) return htmlPage("Checkout is not open", "Paid plans are not on sale yet. You can still split one recording in your browser.");
    return json({ error: "billing_not_configured" }, 503);
  }

  if (path === "/api/pay/return" && request.method === "GET") {
    return new Response(null, { status: 302, headers: { Location: "/" } });
  }

  if (path === "/api/pay/webhook" && request.method === "POST") {
    return json({ error: "billing_not_configured" }, 503);
  }

  if (path === "/api/pay/portal" && request.method === "GET") {
    if (wantsHtml(request)) return htmlPage("Billing is not connected", "There is no billing account to manage yet.");
    return json({ error: "billing_not_configured" }, 503);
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
