import type { Route, SiteConfig } from "@/lib/site-config";
import type { PageContent, PageSection } from "@/lib/content";
import { renderCopy } from "./PageBody";
import { SiteFooter, SiteHeader } from "../site/SiteChrome";

export type PageProps = {
  route: Route;
  content: PageContent;
  config: SiteConfig;
};

type CopyItem = { title?: string; body?: string; label?: string; value?: string };
type CopyFaq = { question: string; answer: string };
type CopyRow = { cells?: string[] };
type CopyTable = { caption?: string; columns?: string[]; rows?: CopyRow[]; lastCheckedAt?: string };

export default function PricingPage({ route, content, config }: PageProps) {
  const page = content as PageContent & { sections?: PageSection[]; faq?: CopyFaq[]; ctas?: { label: string }[] };
  const sections = page.sections ?? [];
  const faq = page.faq ?? [];

  return (
    <>
      <SiteHeader route={route} config={config} />
      <main>
        <article className="page-article pricing-page">
          <header className="page-intro">
            <h1>{page.h1}</h1>
            {page.heroText ? <p className="lede reading">{renderCopy(page.heroText)}</p> : null}
          </header>
          {sections.map((section) => {
            const items = (section.items ?? []) as CopyItem[];
            const table = section.table as CopyTable | undefined;
            return (
              <section className="copy-section" id={section.id} key={section.id}>
                <h2>{section.title}</h2>
                {section.body ? <p className="reading">{renderCopy(section.body)}</p> : null}
                {section.id === "plans" ? (
                  <div className="plan-grid">
                    {items.map((item, index) => {
                      const label = page.ctas?.[index]?.label ?? item.title ?? "Plan";
                      const yearly = /year/i.test(item.body ?? "");
                      return (
                        <article className="plan-card" key={`${item.title}-${index}`}>
                          <h3>{item.title}</h3>
                          {item.body ? <p>{renderCopy(item.body)}</p> : null}
                          {item.title === "Free" ? (
                            <a className="button secondary" href="/#splitter">{label}</a>
                          ) : (
                            <p className="soon">{label}. Checkout is not connected yet, so this {yearly ? "yearly" : "monthly"} plan cannot be bought today.</p>
                          )}
                        </article>
                      );
                    })}
                  </div>
                ) : items.length > 0 ? (
                  <ul className="fact-list">
                    {items.map((item, index) => (
                      <li key={`${section.id}-${index}`}>
                        {item.title ? <strong>{item.title}</strong> : null}
                        {item.label ? <strong>{item.label}</strong> : null}
                        {item.value ? <span> {item.value}</span> : null}
                        {item.body ? <p>{renderCopy(item.body)}</p> : null}
                      </li>
                    ))}
                  </ul>
                ) : null}
                {table?.columns && table.rows ? (
                  <div className="table-scroll">
                    <table>
                      {table.caption ? <caption>{table.caption}</caption> : null}
                      <thead>
                        <tr>{table.columns.map((column) => <th key={column}>{column}</th>)}</tr>
                      </thead>
                      <tbody>
                        {table.rows.map((row, index) => (
                          <tr key={index}>{(row.cells ?? []).map((cell, cellIndex) => <td key={cellIndex}>{cell}</td>)}</tr>
                        ))}
                      </tbody>
                    </table>
                    {table.lastCheckedAt ? <p className="checked">Checked <time dateTime={table.lastCheckedAt}>{table.lastCheckedAt.slice(0, 10)}</time>.</p> : null}
                  </div>
                ) : null}
              </section>
            );
          })}
          {faq.length > 0 ? (
            <section className="copy-section" id="questions">
              <h2>Questions</h2>
              <div className="faq-list">
                {faq.map((item) => (
                  <details key={item.question}>
                    <summary>{item.question}</summary>
                    <p>{renderCopy(item.answer)}</p>
                  </details>
                ))}
              </div>
            </section>
          ) : null}
          <p className="return-line"><a className="return-link" href="/#splitter">Split a recording</a></p>
        </article>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
