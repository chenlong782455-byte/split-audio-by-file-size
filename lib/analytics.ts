import rawSiteConfig from './site-config.json';

declare global {
  interface Window {
    gtag?: (command: 'event', name: string, props: EventProps) => void;
    dataLayer?: EventProps[];
  }
}

export type EventProps = Record<string, string | number | boolean>;
type AnalyticsTags = {
  googleAnalyticsId?: string;
  googleTagManagerId?: string;
};

// The platform owns the tag IDs. The site's own event stream is always sent.
const analyticsTags = (rawSiteConfig as { analyticsTags?: AnalyticsTags }).analyticsTags ?? {};

function sessionId() {
  const key = 'shipsite_sid';
  let sid = sessionStorage.getItem(key);
  if (!sid) {
    sid = crypto.randomUUID().replace(/-/g, '').slice(0, 16);
    sessionStorage.setItem(key, sid);
  }
  return sid;
}

function post(event: Record<string, unknown>) {
  const envelope = {
    event_id: globalThis.crypto.randomUUID(),
    ts: new Date().toISOString(),
    consent: 'no',
    ...event,
  };
  const body = JSON.stringify(envelope);
  if (navigator.sendBeacon) {
    navigator.sendBeacon('/api/_site/events', new Blob([body], { type: 'application/json' }));
    return;
  }
  void fetch('/api/_site/events', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body,
    keepalive: true,
    credentials: 'omit',
  }).catch(() => undefined);
}

export function track(name: string, props: EventProps = {}) {
  if (typeof window === 'undefined') return;
  const path = window.location.pathname;
  // The contract envelope is {name, path, props, sid}. Aggregate storage drops sid.
  const event = { name, path, props, sid: sessionId() };
  if (analyticsTags.googleAnalyticsId && typeof window.gtag === 'function') {
    window.gtag('event', name, props);
  }
  if (analyticsTags.googleTagManagerId) {
    window.dataLayer = window.dataLayer ?? [];
    window.dataLayer.push({ ...props, name, path });
  }
  post(event);
}

export function flushEvents() {
  if (typeof window === 'undefined') return;
  post({ events: [], route: window.location.pathname });
}
