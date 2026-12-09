import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import type { NativeRouteProps } from "./registry";
import { ProseSection } from "./Prose";

export default function LegalPage(p: NativeRouteProps) {
  return (
    <>
      <SiteHeader {...p} />
      <main id="main">
        <section className="first narrow">
          <h1>{p.content.h1}</h1>
          <p>{p.content.heroText}</p>
        </section>
        <div className="page reading">
          {p.content.sections.map((s) => <ProseSection key={s.id} section={s} />)}
          <p className="return"><a className="text-link" href="/">Back to the splitter</a></p>
        </div>
      </main>
      <SiteFooter {...p} />
    </>
  );
}
