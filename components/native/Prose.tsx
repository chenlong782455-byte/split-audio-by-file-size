import type { PageContent } from "../../lib/content";
import { Section } from "../Layout";

type PageSection = PageContent["sections"][number];

function inline(text: string) {
  const parts = text.split(/(\[[^\]]+\]\([^)]+\))/g);
  return parts.map((part, i) => {
    const m = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (m) return <a key={i} href={m[2]}>{m[1]}</a>;
    return <span key={i}>{part}</span>;
  });
}

function tableEl(table: NonNullable<PageSection["table"]>) {
  return (
    <table>
      <caption>{table.caption}</caption>
      <thead>
        <tr>{table.columns.map((c) => <th key={c} scope="col">{c}</th>)}</tr>
      </thead>
      <tbody>
        {table.rows.map((row) => (
          <tr key={row.cells.join("|")}>
            {row.cells.map((cell, i) => i === 0
              ? <th key={cell} scope="row">{cell}</th>
              : <td key={cell} data-label={table.columns[i]}>{cell}</td>)}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function ProseSection({ section }: { section: PageSection }) {
  const table = section.table;
  const body = (
    <>
      {section.body ? section.body.split(/\n\n+/).map((paragraph, i) => (
        <p key={i}>{inline(paragraph)}</p>
      )) : null}
      {section.items?.length && !section.table ? (
        <ul className="facts">
          {section.items.map((item) => (
            <li key={item.title}>
              <strong>{item.title}</strong>
              <span className="fact-body">{inline(item.body)}</span>
            </li>
          ))}
        </ul>
      ) : null}
      {section.steps?.length ? (
        <ol className="steps">
          {section.steps.map((step) => (
            <li key={step.title}>
              <strong>{step.title}</strong>
              <span className="step-body">{inline(step.body)}</span>
            </li>
          ))}
        </ol>
      ) : null}
    </>
  );
  return (
    <Section id={section.id} title={section.title} aside={table ? tableEl(table) : undefined}>
      {body}
    </Section>
  );
}

export function FaqList({ faq, title = "Questions" }: { faq: PageContent["faq"]; title?: string }) {
  if (!faq?.length) return null;
  return (
    <section className="block" id="questions">
      <h2>{title}</h2>
      <div className="faq">
        {faq.map((item) => (
          <details key={item.question}>
            <summary>{item.question}</summary>
            <p>{inline(item.answer)}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
