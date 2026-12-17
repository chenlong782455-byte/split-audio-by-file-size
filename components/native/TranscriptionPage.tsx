"use client";

import Splitter from "./Splitter";
import type { NativeRouteProps } from "./registry";
import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import { FaqList, ProseSection } from "./Prose";
import { uiStringsFor } from "../../lib/ui-strings";

export default function TranscriptionPage(p: NativeRouteProps) {
  const c = p.content;
  return (
    <>
      <SiteHeader {...p} />
      <main id="main">
        <section className="first tool-first" id="tool">
          <div className="lede">
            <h1>{c.h1}</h1>
            <p>{c.heroText}</p>
          </div>
          <Splitter ui={uiStringsFor("en")} language="en" offers={false} />
        </section>
        <article className="page reading">
          {c.sections.map((s) => (
            <ProseSection key={s.id} section={s} />
          ))}
          <FaqList faq={c.faq} title="Common questions" />
        </article>
      </main>
      <SiteFooter {...p} />
    </>
  );
}
