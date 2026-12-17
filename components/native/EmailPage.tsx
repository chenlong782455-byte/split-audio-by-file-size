"use client";

import Splitter from "./Splitter";
import type { NativeRouteProps } from "./registry";
import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import { FaqList, ProseSection } from "./Prose";
import { uiStringsFor } from "../../lib/ui-strings";

export default function EmailPage(p: NativeRouteProps) {
  const c = p.content;
  const primary = c.ctas?.find((item) => item.primary) ?? c.ctas?.[0];
  return (
    <>
      <SiteHeader {...p} />
      <main id="main">
        <section className="first tool-first" id="tool">
          <div className="lede">
            <h1>{c.h1}</h1>
          </div>
          <Splitter ui={uiStringsFor("en")} language="en" offers={false} />
        </section>
        <article className="page reading">
          <p>{c.heroText}</p>
          {c.sections.map((s) => (
            <ProseSection key={s.id} section={s} />
          ))}
          <FaqList faq={c.faq} title="Common questions" />
          {primary ? <p className="return"><a className="text-link" href={primary.href}>{primary.label}</a></p> : null}
        </article>
      </main>
      <SiteFooter {...p} />
    </>
  );
}
