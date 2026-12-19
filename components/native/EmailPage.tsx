"use client";

import type { NativeRouteProps } from "./registry";
import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import { Closing, Section } from "../Layout";
import { FaqList, ProseSection } from "./Prose";

export default function EmailPage(p: NativeRouteProps) {
  const c = p.content;
  const primary = c.ctas?.find((item) => item.primary) ?? c.ctas?.[0];
  return (
    <>
      <SiteHeader {...p} />
      <main id="main">
        <Section>
          <h1>{c.h1}</h1>
          <p className="lead">{c.heroText}</p>
          {primary ? <p><a className="btn" href={primary.href}>{primary.label}</a></p> : null}
        </Section>
        <article>
          {c.sections.map((s) => (
            <ProseSection key={s.id} section={s} />
          ))}
          <FaqList faq={c.faq} title="Common questions" />
          <Closing
            id="start"
            title="Split the recording"
            line="Add the MP3, set the mailbox byte cap, and check each part before you attach it."
            action={<a className="btn" href="/#splitter">Add a recording to split</a>}
          />
        </article>
      </main>
      <SiteFooter {...p} />
    </>
  );
}
