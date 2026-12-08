"use client";

import { useEffect } from "react";
import config from "../lib/site-config.json";
import type { AnalyticsTags as Tags } from "../lib/analytics";

const siteConfig = config as { analyticsTags?: Tags };
let installed = false;

export default function AnalyticsTags() {
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_BUILD_ENV !== "production" || installed) return;
    const tags = siteConfig.analyticsTags;
    if (!tags) return;
    installed = true;

    function append(src: string, attributes: Record<string, string> = {}) {
      const script = document.createElement("script");
      script.src = src;
      script.async = true;
      for (const [name, value] of Object.entries(attributes)) script.setAttribute(name, value);
      document.head.appendChild(script);
    }

    if (tags.ga4) {
      window.dataLayer = window.dataLayer || [];
      window.gtag = function () { window.dataLayer!.push(arguments); };
      window.gtag("js", new Date());
      window.gtag("config", tags.ga4);
      append(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(tags.ga4)}`);
    }
    if (tags.clarity) {
      window.clarity = window.clarity || function () {
        (window.clarity!.q = window.clarity!.q || []).push(arguments);
      };
      append(`https://www.clarity.ms/tag/${encodeURIComponent(tags.clarity)}`);
    }
    if (tags.gtm) {
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
      append(`https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(tags.gtm)}`);
    }
    if (tags.cloudflare) append("https://static.cloudflareinsights.com/beacon.min.js", {
      "data-cf-beacon": JSON.stringify({ token: tags.cloudflare }),
    });
    if (tags.plausible?.src && tags.plausible.domain) append(tags.plausible.src, {
      "data-domain": tags.plausible.domain,
    });
  }, []);
  return null;
}
