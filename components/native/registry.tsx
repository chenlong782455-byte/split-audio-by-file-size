import type { ComponentType } from "react";

import type { Route, SiteConfig } from "../../lib/site-config";

import type { PageContent } from "../../lib/content";

import HomePage from "./HomePage";
import ContactPage from "./ContactPage";
import LegalPage from "./LegalPage";
import PricingPage from "./PricingPage";
import GuidePage from "./GuidePage";
import CompareAudacityPage from "./CompareAudacityPage";
import TranscriptionPage from "./TranscriptionPage";
import EmailPage from "./EmailPage";

// AUTO-COMPOSED by the per-route native authoring pass — entries are
// merged per route from each accepted patch; hand edits are overwritten.
// An unregistered route renders the deterministic composition.

export type NativeRouteProps = {
  route: Route;
  content: PageContent;
  config: SiteConfig;
};

export const nativeRoutes: Record<string, ComponentType<NativeRouteProps>> = {
  "/": HomePage,
  "/contact/": ContactPage,
  "/cookies/": LegalPage,
  "/pricing/": PricingPage,
  "/privacy/": LegalPage,
  "/refund/": LegalPage,
  "/split-audio-for-transcription/": TranscriptionPage,
  "/split-audio-under-25mb-for-whisper/": GuidePage,
  "/split-audio-by-file-size-vs-audacity/": CompareAudacityPage,
  "/split-mp3-for-email/": EmailPage,
  "/terms/": LegalPage,
};

