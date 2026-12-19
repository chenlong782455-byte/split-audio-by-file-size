import type { ReactNode } from "react";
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

function bodyBlocks(text: string) {
  const chunks = text.split(/\n\n+/);
  const nodes: React.ReactNode[] = [];
  let i = 0;
  while (i < chunks.length) {
    const chunk = chunks[i];
    const lines = chunk.split("\n").map((line) => line.trim()).filter(Boolean);
    const items: { marker: "ul" | "ol" | null; text: string }[] = [];
    for (const line of lines) {
      if (line.startsWith("- ")) items.push({ marker: "ul", text: line.slice(2) });
      else if (/^\d+\.\s/.test(line)) items.push({ marker: "ol", text: line.replace(/^\d+\.\s/, "") });
      else items.push({ marker: null, text: line });
    }
    const kinds = new Set(items.map((item) => item.marker));
    if (items.length > 0 && kinds.size === 1 && items[0].marker) {
      const Tag = items[0].marker === "ol" ? "ol" : "ul";
      nodes.push(
        <Tag key={i} className="scan">
          {items.map((item) => <li key={item.text}>{inline(item.text)}</li>)}
        </Tag>
      );
    } else {
      let list: { marker: "ul" | "ol"; text: string }[] = [];
      const flush = () => {
        if (!list.length) return;
        const Tag = list[0].marker === "ol" ? "ol" : "ul";
        const taken = list;
        nodes.push(
          <Tag key={`${i}-${nodes.length}`} className="scan">
            {taken.map((item) => <li key={item.text}>{inline(item.text)}</li>)}
          </Tag>
        );
        list = [];
      };
      items.forEach((item) => {
        if (item.marker) {
          if (list.length && list[0].marker !== item.marker) flush();
          list.push({ marker: item.marker, text: item.text });
        } else {
          flush();
          nodes.push(<p key={`${i}-${nodes.length}`}>{inline(item.text)}</p>);
        }
      });
      flush();
    }
    i += 1;
  }
  return nodes;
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

export function ProseSection({ section, anchors }: { section: PageSection; anchors?: string[] }) {
  const table = section.table;
  const paragraphs = section.body ? bodyBlocks(section.body) : [];
  const anchored = paragraphs.map((node, index) => {
    const id = anchors?.[index];
    return id ? <div key={id} id={id}>{node}</div> : node;
  });
  const body = (
    <>
      {anchored}
      {anchors?.slice(paragraphs.length).map((id) => <span key={id} id={id} />)}
      {section.items?.length && !section.table ? (
        <ul className="facts">
          {section.items.map((item) => (
            <li key={item.title}>
              <strong>{item.title}</strong>{" "}
              {inline(item.body)}
            </li>
          ))}
        </ul>
      ) : null}
      {section.steps?.length ? (
        <ol className="steps">
          {section.steps.map((step) => (
            <li key={step.title}>
              <strong>{step.title}</strong>{" "}
              {inline(step.body)}
            </li>
          ))}
        </ol>
      ) : null}
    </>
  );
  return (
    <Section id={section.id} title={section.title}>
      {body}
      {table ? tableEl(table) : null}
    </Section>
  );
}

export function FaqList({ faq, title = "Questions" }: { faq: PageContent["faq"]; title?: string }) {
  if (!faq?.length) return null;
  return (
    <Section id="questions" title={title}>
      <div className="faq">
        {faq.map((item) => (
          <details key={item.question}>
            <summary>{item.question}</summary>
            <p>{inline(item.answer)}</p>
          </details>
        ))}
      </div>
    </Section>
  );
}
