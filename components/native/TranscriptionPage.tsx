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
        <section className="first" id="tool">
          <div className="lede">
            <h1>{c.h1}</h1>
          </div>
          <Splitter ui={uiStringsFor("en")} language="en" offers={false} />
        </section>
        <p className="lede sample-credit" data-shipsite-example-credit>{uiStringsFor("en").sampleCredit} <a href="https://librivox.org/the-gettysburg-address-by-abraham-lincoln-version-2/" target="_blank" rel="noreferrer">LibriVox</a>. {uiStringsFor("en").fileHint}. {uiStringsFor("en").staysOnDevice}</p>
        <p className="lede">{c.heroText}</p>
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
