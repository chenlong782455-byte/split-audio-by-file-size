import type { ReactNode } from 'react';
import type { PageContent, PageSection } from '../../lib/content';

export type SectionItem = { title?: string; body?: string; label?: string; value?: string };

export function sectionItems(section: PageSection): SectionItem[] {
  return (section.items ?? []) as SectionItem[];
}

export function renderCopy(text: string): ReactNode {
  const parts = text.split(/(\[[^\]]+\]\([^)]+\))/g);
  return (
    <>
      {parts.map((part, index) => {
        const match = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
        if (!match) return <span key={index}>{part}</span>;
        return <a key={index} href={match[2]}>{match[1]}</a>;
      })}
    </>
  );
}

export function PageSections({ content, sections, skip }: { content?: PageContent; sections?: PageSection[]; skip?: string[] }) {
  const skipSet = new Set(skip ?? []);
  return (
    <>
      {(sections ?? content?.sections ?? []).filter((section) => !skipSet.has(section.id)).map((section) => (
        <section key={section.id} id={section.id} className="copy-section">
          <h2>{section.title}</h2>
          {section.body && <p className="reading">{renderCopy(section.body)}</p>}
          {section.steps && section.steps.length > 0 && (
            <ol className="step-list">
              {section.steps.map((step, index) => (
                <li key={`${section.id}-${index}`}>
                  {step.title && <strong>{step.title}</strong>}
                  {step.body && <p>{renderCopy(step.body)}</p>}
                </li>
              ))}
            </ol>
          )}
          {sectionItems(section).length > 0 && (
            <ul className="fact-list">
              {sectionItems(section).map((item, index) => (
                <li key={`${section.id}-item-${index}`}>
                  {item.title && <strong>{item.title}</strong>}
                  {item.body && <p>{renderCopy(item.body)}</p>}
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </>
  );
}

export function LegalPage({ content, children }: { content: PageContent; children?: ReactNode }) {
  return (
    <article className="page-article">
      <header className="page-intro">
        <h1>{content.h1}</h1>
        {content.heroText && <p className="lede reading">{renderCopy(content.heroText)}</p>}
      </header>
      <PageSections content={content} />
      {children}
    </article>
  );
}
