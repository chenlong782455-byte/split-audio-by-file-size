import rawSiteConfig from './site-config.json';

declare global {
  interface Window {
    gtag?: (command: 'event', name: string, props: EventProps) => void;
    dataLayer?: EventProps[];
    plausible?: (name: string, options: { props: EventProps }) => void;
    clarity?: (command: 'event' | 'set', name: string, value?: string) => void;
    __shipsiteEvents?: Array<{ name: string; path: string; at: string }>;
  }
}

export type EventProps = Record<string, string | number | boolean>;
type AnalyticsTags = {
  googleAnalyticsId?: string;
  googleTagManagerId?: string;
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

export function track(name: string, props: EventProps = {}) {
  if (typeof window === 'undefined') return;
  const path = window.location.pathname;
  const at = new Date().toISOString();
  window.__shipsiteEvents = window.__shipsiteEvents ?? [];
  window.__shipsiteEvents.push({ name, path, at });
  // Production only: the page's own analytics tags. The site's event stream is always sent.
  if (process.env.NEXT_PUBLIC_BUILD_ENV === 'production') {
    if (analyticsTags.googleAnalyticsId && typeof window.gtag === 'function') {
      window.gtag('event', name, props);
    }
    if (analyticsTags.googleTagManagerId) {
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

export function flushEvents() {
  // sendBeacon already leaves with the page. An empty envelope is not an event
  // and must not be posted on pagehide, or it can race the visit just sent.
}
