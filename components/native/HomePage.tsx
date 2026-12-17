import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import type { NativeRouteProps } from "./registry";
import { uiStringsFor } from "../../lib/ui-strings";
import "./funnel";
import Splitter from "./Splitter";
import { FaqList, ProseSection } from "./Prose";

export default function HomePage(p: NativeRouteProps) {
  const sections = p.content.sections;
  const tool = sections.find((s) => s.id === "tool");
  const rest = sections.filter((s) => s.id !== "tool");
  return (
    <>
      <SiteHeader {...p} />
      <main id="main">
        <section className="first" id="tool">
          <div className="lede">
            <h1>{p.content.h1}</h1>
          </div>
          <Splitter ui={uiStringsFor("en")} />
        </section>
        <p className="lede sample-credit" data-shipsite-example-credit>{uiStringsFor("en").sampleCredit} <a href="https://librivox.org/the-gettysburg-address-by-abraham-lincoln-version-2/" target="_blank" rel="noreferrer">LibriVox</a>. {uiStringsFor("en").fileHint}. {uiStringsFor("en").staysOnDevice}</p>
        <p className="lede">{p.content.heroText}</p>
        {tool ? <p className="hint">{tool.body}</p> : null}
        <div className="page">
          {rest.map((s) => <ProseSection key={s.id} section={s} />)}
          <FaqList faq={p.content.faq} />
          <p className="return"><a className="text-link" href="#tool">Split a recording</a></p>
        </div>
      </main>
      <SiteFooter {...p} />
    </>
  );
}
