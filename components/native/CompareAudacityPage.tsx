import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import type { NativeRouteProps } from "./registry";
import { uiStringsFor } from "../../lib/ui-strings";
import "./funnel";
import Splitter from "./Splitter";
import { FaqList, ProseSection } from "./Prose";

/** Comparison route only. Whisper and the other guides stay on GuidePage. */
export default function CompareAudacityPage(p: NativeRouteProps) {
  const sections = p.content.sections;
  return (
    <>
      <SiteHeader {...p} />
      <main id="main">
        <section className="first compare-first" id="tool">
          <h1>{p.content.h1}</h1>
          <p className="hint">{p.content.heroText}</p>
          <Splitter ui={uiStringsFor("en")} offers={false} />
        </section>
        {sections.map((s) => <ProseSection key={s.id} section={s} />)}
        <FaqList faq={p.content.faq} />
        <p className="return"><a className="text-link" href="#tool">Split a recording</a></p>
      </main>
      <SiteFooter {...p} />
    </>
  );
}
