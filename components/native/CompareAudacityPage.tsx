import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import { Closing } from "../Layout";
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
          <span id="splitter" />
          <h1>{p.content.h1}</h1>
          <p className="hint">{p.content.heroText}</p>
          <Splitter ui={uiStringsFor("en")} offers={false} />
        </section>
        <article>
          {sections.map((s) => <ProseSection key={s.id} section={s} />)}
          <FaqList faq={p.content.faq} />
          <Closing
            id="start"
            title="Split the recording"
            line="Add the recording, set the byte cap, and check each part before you send it."
            action={<a className="btn" href="#splitter">Add a recording to split</a>}
          />
        </article>
      </main>
      <SiteFooter {...p} />
    </>
  );
}
