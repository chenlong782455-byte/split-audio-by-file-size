"use client";

import type { NativeRouteProps } from "./registry";
import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import { Closing, Section } from "../Layout";
import { FaqList, ProseSection } from "./Prose";

export default function TranscriptionPage(p: NativeRouteProps) {
  const c = p.content;
  return (
    <>
      <SiteHeader {...p} />
      <main id="main">
        <Section>
          <h1>{c.h1}</h1>
          <p className="lead">{c.heroText}</p>
          <p><a className="btn" href="/">Split audio by file size</a></p>
        </Section>
        <article>
          {c.sections.map((s) => (
            <ProseSection
              key={s.id}
              section={s}
              anchors={s.id === "check-intake" ? ["split"] : undefined}
            />
          ))}
          <FaqList faq={c.faq} />
          <Closing
            id="start"
            title="Split the recording"
            line="Add the recording, set the byte cap, and check each part before you transcribe it."
            action={<a className="btn" href="/#splitter">Add a recording to split</a>}
          />
        </article>
      </main>
      <SiteFooter {...p} />
    </>
  );
}
