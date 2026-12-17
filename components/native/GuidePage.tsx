import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import type { NativeRouteProps } from "./registry";
import { FaqList, ProseSection } from "./Prose";

export default function GuidePage(p: NativeRouteProps) {
  const primary = p.content.ctas?.find((c) => c.primary) ?? p.content.ctas?.[0];
  const verb = primary?.label
    ?? (p.route.path.includes("audacity")
      ? "Set the cap"
      : p.route.path.includes("email")
      ? "Split an MP3 for email"
      : p.route.path.includes("whisper")
        ? "Split under the Whisper limit"
        : "Split audio for transcription");
  return (
    <>
      <SiteHeader {...p} />
      <main id="main">
        <section className="first narrow">
          <h1>{p.content.h1}</h1>
          <p className="lead">{p.content.heroText}</p>
          <p><a className="btn" href="/">{verb}</a></p>
        </section>
        <div className="page reading">
          {p.content.sections.map((s) => <ProseSection key={s.id} section={s} />)}
          <FaqList faq={p.content.faq} />
          <p className="return"><a className="text-link" href="/">{verb}</a></p>
        </div>
      </main>
      <SiteFooter {...p} />
    </>
  );
}
