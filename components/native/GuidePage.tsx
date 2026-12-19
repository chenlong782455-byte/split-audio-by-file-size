import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import { Closing, Section } from "../Layout";
import type { NativeRouteProps } from "./registry";
import { FaqList, ProseSection } from "./Prose";
import { en } from "../../lib/ui-strings";

/** Frozen jump targets, each on the paragraph that already says it. */
const FROZEN_ANCHORS: Record<string, Record<string, string[]>> = {
  "/split-audio-under-25mb-for-whisper/": {
    "why-25mb": ["byte-cap", "set-the-cap"],
    "what-changes": ["local-processing"],
    "before-you-upload": ["check-before-upload"],
    "one-cut-handoff": ["handoff"],
  },
};

export default function GuidePage(p: NativeRouteProps) {
  const primary = p.content.ctas?.find((c) => c.primary) ?? p.content.ctas?.[0];
  const verb = primary?.label ?? "Split audio for transcription";
  const anchors = FROZEN_ANCHORS[p.route.path] ?? {};
  return (
    <>
      <SiteHeader {...p} />
      <main id="main">
        <Section>
          <h1>{p.content.h1}</h1>
          <p className="lead">{p.content.heroText}</p>
          <p><a className="btn" href="/#splitter">{verb}</a></p>
        </Section>
        <article>
          {p.content.sections.map((s) => (
            <ProseSection key={s.id} section={s} anchors={anchors[s.id]} />
          ))}
          <FaqList faq={p.content.faq} />
          <Closing
            id="start"
            title="Split the recording"
            line="Set the byte cap on the original recording, then check each part before you hand it off."
            action={<a className="btn" href="/#splitter">{en.addRecording}</a>}
          />
        </article>
      </main>
      <SiteFooter {...p} />
    </>
  );
}
