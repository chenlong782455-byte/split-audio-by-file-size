// Standard event receiver for the template analytics contract
// (.shipsite/plan/owner-accounts.md, Analytics).
//
// The conversion brief reads shipsite_events rows whose id is "evt_" plus 16
// lowercase hex characters, ordered by occurred_at. A visit is page_view with
// props.entrance === true. Environment and project come from the Worker's own
// vars, never the body, so a preview visit cannot be written as production.
//
// Privacy follows runtimePrivacy. Aggregate stores no sid, ip, user agent,
// visitor or email: the page still sends sid, and storage drops it. Session
// mode keeps that 16-hex sid and nothing else about the browser. Consent
// required means the envelope must say consent: "yes".
// Duplicate event_id is stored once. Names that only the server may emit
// (purchase, refund, checkout_started, checkout_completed) are refused from
// the browser and stored under an evs_ id by the Worker.

import { json } from "./http.mjs";

const SERVER_ONLY = new Set(["purchase", "refund", "checkout_started", "checkout_completed"]);
const NAME_RE = /^[a-z][a-z0-9_]{1,39}$/;
const PATH_RE = /^\/[A-Za-z0-9._~!$&'()*+,;=:@%/-]{0,239}$/;
const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_EVENTS = 20;
const RATE_WINDOW_MS = 60 * 1000;
const RATE_LIMIT = 60;
const QA_VISIT_RE = /^[A-Za-z0-9._:-]{1,80}$/;

const rateBuckets = new Map();

function privacyMode(env) {
  const mode = String(env.SHIPSITE_ANALYTICS_PRIVACY ?? "aggregate").toLowerCase();
  return mode === "session" ? "session" : "aggregate";
}

function consentRequired(env) {
  const value = String(env.SHIPSITE_ANALYTICS_CONSENT ?? "false").toLowerCase();
  return value === "1" || value === "true" || value === "yes";
}

function environmentOf(env) {
  return env.SHIPSITE_ENVIRONMENT === "production" ? "production" : "preview";
}

function projectOf(env) {
  const id = String(env.SHIPSITE_PROJECT_ID ?? "").trim();
  return /^prj_[A-Za-z0-9-]{4,80}$/.test(id) ? id : "";
}

// The brief counts only "evt_" plus 16 lowercase hex. The page sends a UUID
// (event_id); keep its first 16 hex digits so the same id is stored once.
function eventIdOf(raw) {
  const given = typeof raw === "string" ? raw.trim().toLowerCase() : "";
  if (/^evt_[0-9a-f]{16}$/.test(given)) return given;
  const hex = given.replace(/-/g, "");
  if (/^[0-9a-f]{16,32}$/.test(hex)) return `evt_${hex.slice(0, 16)}`;
  return `evt_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
}

// Session mode stores the visit id the page sent (16 lowercase hex). Aggregate
// stores none. IP, user agent and email are never stored.
function sidOf(raw, env) {
  if (privacyMode(env) !== "session") return "";
  if (typeof raw !== "string") return "";
  const sid = raw.trim().toLowerCase();
  return /^[0-9a-f]{16}$/.test(sid) ? sid : "";
}

function pathOf(raw) {
  if (typeof raw !== "string") return "";
  const path = raw.trim();
  if (!PATH_RE.test(path)) return "";
  return path.slice(0, 240);
}

function scalarProps(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const props = {};
  for (const [key, value] of Object.entries(raw)) {
    if (!/^[a-z][a-z0-9_]{0,40}$/.test(key)) continue;
    // The browser never decides environment, project or session. Those come
    // from the deploy config, or are dropped in aggregate mode.
    if (key === "environment" || key === "project_id" || key === "sid" || key === "session") continue;
    if (typeof value === "boolean" || typeof value === "number") {
      if (typeof value === "number" && !Number.isFinite(value)) continue;
      props[key] = value;
    } else if (typeof value === "string") {
      props[key] = value.slice(0, 240);
    }
    if (Object.keys(props).length >= 16) break;
  }
  return props;
}

function oneEvent(raw, env, now) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { drop: "malformed" };
  const name = typeof raw.name === "string" ? raw.name.trim() : "";
  if (!NAME_RE.test(name)) return { drop: "bad_name" };
  if (SERVER_ONLY.has(name)) return { drop: "server_only" };
  const consented = !consentRequired(env) || raw.consent === "yes";
  if (!consented) return { drop: "no_consent" };
  const path = pathOf(raw.path);
  if (!path) return { drop: "bad_path" };
  const props = scalarProps(raw.props);
  // A visit is a boolean. A string "true" is not an entrance.
  if ("entrance" in props && typeof props.entrance !== "boolean") delete props.entrance;
  return {
    row: {
      id: eventIdOf(raw.event_id),
      name,
      path,
      props: JSON.stringify(props),
      occurred_at: now,
      created_at: now,
      sid: sidOf(raw.sid, env),
      environment: environmentOf(env),
      project_id: projectOf(env),
    },
  };
}

function eventsOf(body) {
  if (Array.isArray(body)) return body.slice(0, MAX_EVENTS);
  if (body && typeof body === "object" && Array.isArray(body.events)) return body.events.slice(0, MAX_EVENTS);
  if (body && typeof body === "object" && typeof body.name === "string") return [body];
  return [];
}

function rateKey(request) {
  const qa = request.headers.get("x-shipsite-qa-visit");
  if (qa && QA_VISIT_RE.test(qa)) return `qa:${qa}`;
  return request.headers.get("cf-connecting-ip") || "unknown";
}

function rateLimited(request, count) {
  const now = Date.now();
  const key = rateKey(request);
  const bucket = rateBuckets.get(key);
  if (!bucket || now - bucket.start >= RATE_WINDOW_MS) {
    rateBuckets.set(key, { start: now, count });
    if (rateBuckets.size > 2000) {
      for (const [stored, value] of rateBuckets) {
        if (now - value.start >= RATE_WINDOW_MS) rateBuckets.delete(stored);
      }
    }
    return false;
  }
  bucket.count += count;
  return bucket.count > RATE_LIMIT;
}

async function ensureContract(db) {
  const columns = await db.prepare("PRAGMA table_info(shipsite_events)").all();
  const names = new Set((columns.results ?? []).map((column) => column.name));
  if (!names.size) {
    await db.prepare(
      "CREATE TABLE IF NOT EXISTS shipsite_events (id TEXT PRIMARY KEY, name TEXT NOT NULL, path TEXT NOT NULL, props TEXT NOT NULL, created_at TEXT NOT NULL, occurred_at TEXT, sid TEXT, environment TEXT, project_id TEXT)",
    ).run();
    return;
  }
  if (!names.has("occurred_at")) {
    await db.prepare("ALTER TABLE shipsite_events ADD COLUMN occurred_at TEXT").run();
  }
  if (!names.has("sid")) {
    await db.prepare("ALTER TABLE shipsite_events ADD COLUMN sid TEXT").run();
  }
  if (!names.has("environment")) {
    await db.prepare("ALTER TABLE shipsite_events ADD COLUMN environment TEXT").run();
  }
  if (!names.has("project_id")) {
    await db.prepare("ALTER TABLE shipsite_events ADD COLUMN project_id TEXT").run();
  }
}

async function insertRow(db, row) {
  const existing = await db.prepare("SELECT id FROM shipsite_events WHERE id = ?").bind(row.id).first();
  if (existing) return "duplicate";
  await db.prepare(
    `INSERT INTO shipsite_events
       (id, name, path, props, created_at, occurred_at, sid, environment, project_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).bind(
    row.id,
    row.name,
    row.path,
    row.props,
    row.created_at,
    row.occurred_at,
    row.sid,
    row.environment,
    row.project_id,
  ).run();
  return "stored";
}

async function pruneOld(db, now) {
  const cutoff = new Date(Date.parse(now) - 90 * DAY_MS).toISOString();
  await db.prepare("DELETE FROM shipsite_events WHERE occurred_at IS NOT NULL AND occurred_at < ?").bind(cutoff).run();
}

// Server-only funnel step. The browser cannot emit this name (SERVER_ONLY).
// Call it only after a future webhook or success return has verified a paid
// session. Payments are closed, so nothing calls this yet. Do not invent a payment.
export async function recordCheckoutCompleted(env, { reason, tier, amountUsd, sessionId, path }) {
  if (!env?.DB) return { stored: false, reason: "no-store" };
  const now = new Date().toISOString();
  const props = {
    reason: typeof reason === "string" && reason ? reason : "paid",
    server: true,
  };
  if (typeof tier === "string" && /^[a-z][a-z0-9_-]{0,40}$/.test(tier)) props.tier = tier;
  if (typeof amountUsd === "number" && Number.isFinite(amountUsd)) props.amount_usd = amountUsd;
  if (typeof sessionId === "string" && /^[A-Za-z0-9._:-]{1,80}$/.test(sessionId)) props.session_id = sessionId;
  const row = {
    id: `evs_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`,
    name: "checkout_completed",
    path: pathOf(path) || "/",
    props: JSON.stringify(props),
    created_at: now,
    occurred_at: now,
    sid: "",
    environment: environmentOf(env),
    project_id: projectOf(env),
  };
  await ensureContract(env.DB);
  const result = await insertRow(env.DB, row);
  return { stored: result === "stored", id: row.id, result };
}

// POST /api/_site/events. Returns the response, or null when the route is not ours.

export async function handleEvents(request, env) {
  const url = new URL(request.url);
  if (url.pathname !== "/api/_site/events") return null;
  if (request.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: { Allow: "POST, OPTIONS", "Cache-Control": "no-store" },
    });
  }
  if (request.method !== "POST") {
    return json({ error: "method_not_allowed" }, 405, { Allow: "POST, OPTIONS" });
  }
  if (!env.DB) return json({ error: "events_unavailable" }, 503);
  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "invalid_json" }, 400);
  }
  const incoming = eventsOf(body);
  if (incoming.some((event) => SERVER_ONLY.has(String(event?.name || "").trim()))) {
    return json({ error: "server_only_event" }, 400);
  }
  if (incoming.length && rateLimited(request, incoming.length)) {
    return json({ error: "rate_limited" }, 429);
  }
  const now = new Date().toISOString();
  const accepted = [];
  const dropped = [];
  let ready = false;
  for (const raw of incoming) {
    const parsed = oneEvent(raw, env, now);
    if (parsed.drop) {
      dropped.push(parsed.drop);
      continue;
    }
    try {
      if (!ready) {
        await ensureContract(env.DB);
        ready = true;
      }
      const result = await insertRow(env.DB, parsed.row);
      accepted.push({ id: parsed.row.id, name: parsed.row.name, result });
    } catch (error) {
      console.warn(`events-insert-failed: ${error?.message ?? error}`);
      dropped.push("store_failed");
    }
  }
  if (ready) {
    try {
      await pruneOld(env.DB, now);
    } catch (error) {
      console.warn(`events-prune-failed: ${error?.message ?? error}`);
    }
  }
  return json({
    ok: true,
    accepted: accepted.length,
    stored: accepted.filter((row) => row.result === "stored").length,
    duplicates: accepted.filter((row) => row.result === "duplicate").length,
    dropped: dropped.length,
  });
}
