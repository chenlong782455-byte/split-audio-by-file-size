import type { Route, SiteConfig } from "@/lib/site-config";
import type { PageContent, PageSection } from "@/lib/content";
import { renderCopy } from "./PageBody";
import { uiStringsFor } from "@/lib/ui-strings";
import { SiteFooter, SiteHeader } from "../site/SiteChrome";
import Splitter from "./Splitter";

export type PageProps = {
  route: Route;
  content: PageContent;
  config: SiteConfig;
};

type CopyItem = { title?: string; body?: string; value?: string };
type CopyStep = { title?: string; body?: string };
type CopyFaq = { question: string; answer: string };
type HomeContent = {
  h1?: string;
  heroText?: string;
  ctas: PageContent["ctas"];
  sections?: PageSection[];
  faq?: CopyFaq[];
};

export default function HomePage({ route, content, config }: PageProps) {
  const page = content as HomeContent;
  const sections = page.sections ?? [];
  const language = "en";
  const ui = uiStringsFor(language);

  return (
    <>
      <SiteHeader route={route} config={config} />
      <main id="main" tabIndex={-1}>
        <section className="home-hero" aria-labelledby="home-title" style={{ position: "relative", zIndex: 1 }}>
          <div className="wrap hero-grid">
            <div className="hero-copy">
              <h1 id="home-title">{page.h1}</h1>
              <p className="lede">{page.heroText}</p>
              <a className="hero-cta text-link" href={page.ctas[0].href}>{page.ctas[0].label}</a>
            </div>
            <div className="hero-tool">
              <Splitter language={language} ui={ui} />
              <figure className="signature-strip">
                <svg viewBox="0 0 640 72" role="img" aria-label="An interviewer putting away the recording after the conversation">
                  <rect width="640" height="72" fill="#88143f" />
                  <rect x="18" y="16" width="44" height="40" rx="6" fill="#efabc2" />
                  <circle cx="40" cy="36" r="10" fill="#301321" />
                  <rect x="78" y="22" width="150" height="8" rx="4" fill="#f6d7e2" />
                  <rect x="78" y="38" width="96" height="6" rx="3" fill="#c45c82" />
                  <g fill="#f6d7e2">
                    <rect x="280" y="28" width="18" height="16" rx="2" />
                    <rect x="306" y="18" width="18" height="36" rx="2" />
                    <rect x="332" y="24" width="18" height="24" rx="2" />
                    <rect x="358" y="12" width="18" height="48" rx="2" />
                    <rect x="384" y="20" width="18" height="32" rx="2" />
                    <rect x="410" y="30" width="18" height="12" rx="2" />
                  </g>
                  <rect x="460" y="22" width="150" height="28" rx="6" fill="#f6d7e2" />
                  <rect x="472" y="32" width="86" height="8" rx="4" fill="#88143f" />
                </svg>
                <figcaption>The receipt is where each finished part is checked against the cap.</figcaption>
              </figure>
            </div>
          </div>
        </section>
        <div className="content-sections">
          {sections.map((section) => {
            const items = (section.items ?? []) as CopyItem[];
            const steps = (section.steps ?? []) as CopyStep[];
            return (
              <section className="copy-section" id={section.id} key={section.id}>
                <div className="wrap reading">
                  <h2>{section.title}</h2>
                  {section.body ? <p>{renderCopy(section.body)}</p> : null}
                  {steps.length ? (
                    <ol className="step-list">
                      {steps.map((step) => (
                        <li key={step.title}>
                          <strong>{step.title}.</strong> {step.body ? renderCopy(step.body) : null}
                        </li>
                      ))}
                    </ol>
                  ) : null}
                  {items.length ? (
                    <ul className="fact-list">
                      {items.map((item) => (
                        <li key={item.title}>
                          <details><summary>{item.title}</summary><p>{item.body ? renderCopy(item.body) : item.value}</p></details>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              </section>
            );
          })}
          {page.faq?.length ? (
            <section className="copy-section faq-section" id="questions">
              <div className="wrap reading">
                <h2>{ui.questions}</h2>
                <dl className="faq-list">
                  {page.faq.map((item) => (
                    <div key={item.question}>
                      <dt>{item.question}</dt>
                      <dd>{renderCopy(item.answer)}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            </section>
          ) : null}
        </div>
        <section className="close-section">
          <div className="wrap reading">
            <a className="close-link" href="#splitter">{ui.backToSplit}</a>
          </div>
        </section>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
