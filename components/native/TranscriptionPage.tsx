"use client";

import type { NativeRouteProps } from "./registry";
import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import { Section } from "../Layout";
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
            <ProseSection key={s.id} section={s} />
          ))}
          <FaqList faq={c.faq} title="Common questions" />
          <p className="return"><a className="text-link" href="/">Split audio by file size</a></p>
        </article>
      </main>
      <SiteFooter {...p} />
    </>
  );
}
