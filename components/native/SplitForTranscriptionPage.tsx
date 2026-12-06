import { SiteFooter, SiteHeader } from '../site/SiteChrome';
import type { PageProps } from './HomePage';
import { PageSections, renderCopy } from './PageBody';

export default function SplitForTranscriptionPage({ route, content, config }: PageProps) {
  const cta = content.ctas.find((item) => item.primary) ?? content.ctas[0];
  return (
    <>
      <SiteHeader route={route} config={config} />
      <main id="main">
        <article className="page-article">
          <header className="page-intro">
            <h1>{content.h1}</h1>
            {content.heroText ? <p className="lede reading">{renderCopy(content.heroText)}</p> : null}
            {cta ? <p><a className="button primary" href={cta.href}>{cta.label}</a></p> : null}
          </header>

          <PageSections content={content} />

          {content.faq?.length ? (
            <section className="copy-section" id="faq" aria-labelledby="faq-title">
              <h2 id="faq-title">Questions about splitting for transcription</h2>
              <div className="faq-list">
                {content.faq.map((item) => (
                  <details key={item.question}>
                    <summary>{item.question}</summary>
                    <p>{renderCopy(item.answer)}</p>
                  </details>
                ))}
              </div>
            </section>
          ) : null}

          <section className="page-section close-section" id="start-splitting" aria-label="Split your recording">
            {cta ? <p><a className="return-link" href={cta.href}>{cta.label}</a></p> : null}
            <p className="reading">Compare the plans on the <a href="/pricing/">pricing page</a>.</p>
          </section>
        </article>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
