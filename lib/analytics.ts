import rawSiteConfig from './site-config.json';

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
    dataLayer?: unknown[];
    plausible?: (name: string, options: { props: EventProps }) => void;
    clarity?: ((...args: unknown[]) => void) & { q?: unknown[] };
    __shipsiteEvents?: Array<{ name: string; path: string; at: string }>;
  }
}

export type EventProps = Record<string, string | number | boolean>;
export type AnalyticsTags = {
  clarity?: string;
  cloudflare?: string;
  plausible?: { src: string; domain: string };
  ga4?: string;
  gtm?: string;
};

// The platform owns the tag IDs. The site's own event stream is always sent.
const analyticsTags = (rawSiteConfig as { analyticsTags?: AnalyticsTags }).analyticsTags ?? {};

const ANALYTICS_MODE = (rawSiteConfig as { runtimePrivacy?: { analytics?: string } }).runtimePrivacy?.analytics ?? 'aggregate';

function post(event: Record<string, unknown>) {
  const body = JSON.stringify(event);
  if (navigator.sendBeacon) {
    navigator.sendBeacon('/api/_site/events', new Blob([body], { type: 'application/json' }));
    return;
  }
  // A keepalive fetch whose body is never read stays open and stalls idle checks.
  void fetch('/api/_site/events', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body,
    keepalive: true,
    credentials: 'omit',
  }).then((response) => {
    response.body?.cancel();
  }).catch(() => undefined);
}

/** Notes a report the site already posted, so a later duplicate on the same path is dropped. Never writes the kit's watcher flag. */
function markOwn(name: string, path: string) {
  const w = window as Window & { __shipsiteOwnReportList?: Array<{ name: string; path: string; at: number }> };
  if (!Array.isArray(w.__shipsiteOwnReportList)) return;
  w.__shipsiteOwnReportList.push({ name, path, at: Date.now() });
  if (w.__shipsiteOwnReportList.length > 12) w.__shipsiteOwnReportList.shift();
}

export function track(name: string, props: EventProps = {}) {
  if (typeof window === 'undefined') return;
  const path = window.location.pathname;
  const at = new Date().toISOString();
  markOwn(name, path);
  window.__shipsiteEvents = window.__shipsiteEvents ?? [];
  window.__shipsiteEvents.push({ name, path, at });
  // Production only: the page's own analytics tags. The site's event stream is always sent.
  if (process.env.NEXT_PUBLIC_BUILD_ENV === 'production') {
    if (analyticsTags.ga4 && typeof window.gtag === 'function') {
      window.gtag('event', name, props);
    }
    if (analyticsTags.gtm) {
      window.dataLayer = window.dataLayer ?? [];
      window.dataLayer.push({ name, path, at });
    }
    if (typeof window.plausible === 'function') window.plausible(name, { props });
    if (typeof window.clarity === 'function') {
      window.clarity('event', name);
      window.clarity('set', 'funnel_step', name);
    }
  }
  if (ANALYTICS_MODE === 'none') return;
  // Aggregate sends no sid and keeps nothing in the browser. Session mode
  // would send a 16-hex sid only after consent; this site is aggregate.
  const event: Record<string, unknown> = {
    event_id: globalThis.crypto.randomUUID(),
    name,
    path,
    props,
  };
  post(event);
}

/** A visit or an export cannot wait for the kit's deferred flush. */
function postNow(name: string, props: EventProps = {}) {
  if (typeof window === "undefined") return;
  const path = window.location.pathname || "/";
  markOwn(name, path);
  const body = JSON.stringify({
    event_id: globalThis.crypto.randomUUID(),
    name,
    path,
    props,
  });
  try {
    if (navigator.sendBeacon) {
      const sent = navigator.sendBeacon("/api/_site/events", new Blob([body], { type: "application/json" }));
      if (sent) return;
    }
  } catch {
    /* fetch below */
  }
  void fetch("/api/_site/events", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body,
    keepalive: true,
  }).catch(() => undefined);
}

export function flushEvents() {
  // sendBeacon already leaves with the page. An empty envelope is not an event
  // and must not be posted on pagehide, or it can race the visit just sent.
}

const seenPaths = new Set<string>();

/** The visit: a page_view whose props carry entrance: true on the first page of a tab. */
export function trackPageView() {
  if (typeof window === 'undefined') return;
  const path = window.location.pathname || '/';
  const props: EventProps = {};
  if (!seenPaths.has('__entrance')) {
    seenPaths.add('__entrance');
    props.entrance = true;
  }
  if (seenPaths.has(path)) return;
  seenPaths.add(path);
  // One immediate report. A second page_view of the same path (the kit's own
  // deferred send) would cancel this entrance in the brief's event record.
  postNow("page_view", props);
}

/** The export, posted at the click so a file download cannot outrun the report. */
export function trackExport(props: EventProps = {}) {
  postNow("export", props);
}

// The one funnel delegate (owner-accounts.md). Copied exactly, unchanged.
// paywall_shown carries {moment, offer_id, variant, ref}. The limit reason is
// recorded by limit_hit, not by adding a field this function does not have.
export function installShipsiteFunnel(trackFn: (name: string, props: EventProps) => void) {
  if (typeof window === "undefined" || typeof document === "undefined") return null;
  const host = window as Window & { __shipsiteFunnel?: { version: string; ref: string; events: unknown[] } };
  if (host.__shipsiteFunnel) return host.__shipsiteFunnel;
  var MOMENTS = ["wait", "limit", "result", "export", "return", "page"];
  var TAG = /^[a-z0-9][a-z0-9_.-]{0,39}$/i;
  var VARIANT = /^(?:[a-z0-9][a-z0-9_.-]{0,39}|[a-z][a-z0-9_]{2,15}:[a-z][a-z0-9_]{0,7}(?:,[a-z][a-z0-9_]{2,15}:[a-z][a-z0-9_]{0,7})*)$/;
  var ref = Array.from(crypto.getRandomValues(new Uint8Array(8)), function (b) { return b.toString(16).padStart(2, "0"); }).join("");
  var state = { version: "selling-funnel.v1", ref: ref, events: [] as unknown[] };
  host.__shipsiteFunnel = state;
  function own(el: Element) {
    var out: EventProps = {};
    var moment = el.getAttribute("data-shipsite-moment");
    if (moment && MOMENTS.indexOf(moment) >= 0) out.moment = moment;
    var offer = el.getAttribute("data-shipsite-offer");
    if (offer && TAG.test(offer)) out.offer_id = offer;
    var variant = el.getAttribute("data-shipsite-variant");
    if (variant && variant.length <= 80 && VARIANT.test(variant)) out.variant = variant;
    return out;
  }
  function tagsOf(el: Element) {
    var out = own(el);
    var wall = el.closest("[data-shipsite-paywall]");
    if (wall && wall !== el) { var w = own(wall); for (var key in w) if (!(key in out)) out[key] = w[key]; }
    return out;
  }
  function report(name: string, props: EventProps) {
    var body = Object.assign({}, props, { ref: ref });
    state.events.push({ name: name, props: body, at: new Date().toISOString() });
    try { trackFn(name, body); } catch (e) { /* a tracker failure never blocks the tool */ }
  }
  function decorate(a: Element) {
    if (!a || !a.getAttribute || !a.getAttribute("href")) return;
    try {
      var url = new URL(a.getAttribute("href") || "", location.href);
      if (url.origin !== location.origin) return;
      var t = tagsOf(a);
      url.searchParams.set("sfr", ref);
      if (t.offer_id) url.searchParams.set("offer", String(t.offer_id));
      if (t.variant) url.searchParams.set("variant", String(t.variant));
      if (t.moment) url.searchParams.set("moment", String(t.moment));
      var next = url.pathname + url.search + url.hash;
      if (a.getAttribute("href") !== next) a.setAttribute("href", next);
    } catch (e) { /* a bad href is left as written */ }
  }
  function shown(el: Element) {
    if (el.closest("[hidden]") || el.closest("[aria-hidden=true]")) return false;
    var r = el.getBoundingClientRect();
    if (!(r.width > 0 && r.height > 0)) return false;
    var s = getComputedStyle(el);
    return s.visibility !== "hidden" && s.display !== "none" && Number(s.opacity || 1) > 0;
  }
  var showing = new WeakSet<Element>();
  function scan() {
    document.querySelectorAll("[data-shipsite-paywall]").forEach(function (el) {
      var now = shown(el);
      if (now && !showing.has(el)) { showing.add(el); report("paywall_shown", tagsOf(el)); }
      else if (!now && showing.has(el)) showing.delete(el);
    });
    document.querySelectorAll("a[data-shipsite-cta]").forEach(decorate);
  }
  document.addEventListener("click", function (event) {
    var target = event.target as Element | null;
    var el = target && target.closest ? target.closest("[data-shipsite-cta]") : null;
    if (!el) return;
    var a = el.closest("a[href]");
    if (a) decorate(a);
    report("cta_click", tagsOf(el));
  }, true);
  if (typeof MutationObserver === "function") {
    new MutationObserver(scan).observe(document.documentElement, { childList: true, subtree: true, attributes: true });
  }
  window.addEventListener("scroll", scan, true);
  window.addEventListener("resize", scan);
  scan();
  return state;
}
