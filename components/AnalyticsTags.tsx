"use client";

import { useEffect } from "react";
import { siteConfig } from "@/lib/site-config";

function present(value: string | undefined): value is string {
  return typeof value === "string" && value.length > 0;
}

function addScript(src: string, attributes?: Record<string, string>, defer = false): void {
  for (const node of document.scripts) {
    if (node.src === src) return;
  }
  const script = document.createElement("script");
  script.src = src;
  if (defer) script.defer = true;
  else script.async = true;
  if (attributes) {
    for (const [name, value] of Object.entries(attributes)) {
      script.setAttribute(name, value);
    }
  }
  document.head.appendChild(script);
}

/**
 * Loads the owner's analytics tags from siteConfig.analyticsTags.
 * Production builds only: a preview never sends these requests.
 * Renders nothing; scripts are appended to document.head.
 */
export function AnalyticsTags() {
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_BUILD_ENV !== "production") return;
    const tags = siteConfig.analyticsTags;
    if (!tags || document.documentElement.dataset.analyticsTags === "1") return;
    document.documentElement.dataset.analyticsTags = "1";

    const ga4 = tags.ga4;
    if (present(ga4)) {
      window.dataLayer = window.dataLayer || [];
      window.gtag = function gtag() {
        window.dataLayer?.push(arguments);
      };
      window.gtag("js", new Date());
      window.gtag("config", ga4);
      addScript(`https://www.googletagmanager.com/gtag/js?id=${ga4}`);
    }

    const clarity = tags.clarity;
    if (present(clarity)) {
      window.clarity =
        window.clarity ||
        function clarity() {
          (window.clarity!.q = window.clarity!.q || []).push(arguments);
        };
      addScript(`https://www.clarity.ms/tag/${clarity}`);
    }

    const gtm = tags.gtm;
    if (present(gtm)) {
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
      addScript(`https://www.googletagmanager.com/gtm.js?id=${gtm}`);
    }

    const cloudflare = tags.cloudflare;
    if (present(cloudflare)) {
      addScript(
        "https://static.cloudflareinsights.com/beacon.min.js",
        { "data-cf-beacon": JSON.stringify({ token: cloudflare }) },
        true,
      );
    }

    const plausible = tags.plausible;
    if (plausible && present(plausible.src)) {
      const attributes: Record<string, string> = {};
      if (present(plausible.domain)) attributes["data-domain"] = plausible.domain;
      addScript(plausible.src, attributes, true);
    }
  }, []);

  return null;
}
