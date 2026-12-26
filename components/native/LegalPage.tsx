import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import type { NativeRouteProps } from "./registry";
import { Section } from "../Layout";
import type { PageContent } from "../../lib/content";

type Section = PageContent["sections"][number];

function agreementClaim(body: string): boolean {
  return /agree to these terms|states the terms of service/i.test(body);
}

function decisionSection(sections: Section[]): Section | undefined {
  return sections.find((s) => /acceptable use|terms of service|^terms$/i.test(s.title) && agreementClaim(s.body || ""))
    || sections.find((s) => agreementClaim(s.body || ""));
}

/** A small diagram or table the eye can land on, drawn from facts already in the section. */
function anchor(section: Section) {
  if (section.table) return null;
  const id = section.id;
  if (id === "termination") {
    return (
      <figure className="legal-anchor">
        <svg viewBox="0 0 360 120" role="img" aria-label="Stop, suspend, or close: three ways use of the site can end">
          <rect x="8" y="16" width="100" height="88" rx="8" fill="#fff9fb" stroke="#795263" />
          <rect x="130" y="16" width="100" height="88" rx="8" fill="#fff9fb" stroke="#795263" />
          <rect x="252" y="16" width="100" height="88" rx="8" fill="#fff9fb" stroke="#795263" />
          <text x="58" y="52" textAnchor="middle" fontSize="13" fill="#301321">You stop</text>
          <text x="58" y="72" textAnchor="middle" fontSize="11" fill="#533042">any time</text>
          <text x="180" y="52" textAnchor="middle" fontSize="13" fill="#301321">Access ends</text>
          <text x="180" y="72" textAnchor="middle" fontSize="11" fill="#533042">if terms break</text>
          <text x="302" y="52" textAnchor="middle" fontSize="13" fill="#301321">Site closes</text>
          <text x="302" y="72" textAnchor="middle" fontSize="11" fill="#533042">feature or all</text>
        </svg>
        <figcaption>Three endings: you leave, access is suspended, or a feature closes.</figcaption>
        <table>
          <caption>What ending use does to a paid period</caption>
          <thead>
            <tr><th scope="col">Ending</th><th scope="col">Who</th><th scope="col">Paid period</th></tr>
          </thead>
          <tbody>
            <tr><th scope="row">Stop using</th><td>You, any time</td><td>Refund policy</td></tr>
            <tr><th scope="row">Suspend access</th><td>Operator, broken terms</td><td>Refund policy</td></tr>
            <tr><th scope="row">Close a feature</th><td>Operator</td><td>Refund policy</td></tr>
          </tbody>
        </table>
      </figure>
    );
  }
  if (id === "your-content") {
    return (
      <table>
        <caption>Where your files stay</caption>
        <thead>
          <tr><th scope="col">What</th><th scope="col">Stays</th><th scope="col">Sent to the operator</th></tr>
        </thead>
        <tbody>
          <tr><th scope="row">Files and settings</th><td>Yours</td><td>No, while work stays in the browser</td></tr>
          <tr><th scope="row">Results</th><td>Yours to use</td><td>Your responsibility</td></tr>
        </tbody>
      </table>
    );
  }
  if (id === "intellectual-property") {
    return (
      <table>
        <caption>What you may copy</caption>
        <thead>
          <tr><th scope="col">Thing</th><th scope="col">Owner</th><th scope="col">You may</th></tr>
        </thead>
        <tbody>
          <tr><th scope="row">Site text, design, code</th><td>Operator</td><td>Not copy or resell the site</td></tr>
          <tr><th scope="row">Your results</th><td>You</td><td>Use them personally or commercially</td></tr>
        </tbody>
      </table>
    );
  }
  if (id === "liability") {
    return (
      <table>
        <caption>What the site does not promise</caption>
        <thead>
          <tr><th scope="col">Claim</th><th scope="col">Promise</th></tr>
        </thead>
        <tbody>
          <tr><th scope="row">Accuracy of results</th><td>None. Check before you rely on them.</td></tr>
          <tr><th scope="row">Uninterrupted use</th><td>None. Keep your original files.</td></tr>
          <tr><th scope="row">Consequential loss</th><td>Not liable, to the extent the law allows.</td></tr>
        </tbody>
      </table>
    );
  }
  if (id === "changes-to-these-terms" || id === "terms") {
    return (
      <table>
        <caption>When updated terms apply</caption>
        <thead>
          <tr><th scope="col">Step</th><th scope="col">What happens</th></tr>
        </thead>
        <tbody>
          <tr><th scope="row">Published here</th><td>The new terms replace the old ones on this page.</td></tr>
          <tr><th scope="row">You keep using the site</th><td>That use accepts the update.</td></tr>
          <tr><th scope="row">Paid plan</th><td>Price, renewal, cancel and refund stay on the pricing and refund pages.</td></tr>
        </tbody>
      </table>
    );
  }
  return (
    <table>
      <caption>{section.title}</caption>
      <thead>
        <tr><th scope="col">Point</th><th scope="col">Rule</th></tr>
      </thead>
      <tbody>
        <tr><th scope="row">Lawful use</th><td>Only files you have the right to use.</td></tr>
        <tr><th scope="row">No disruption</th><td>Do not overload, scrape, or get around the site.</td></tr>
      </tbody>
    </table>
  );
}

export default function LegalPage(p: NativeRouteProps) {
  const decide = decisionSection(p.content.sections);
  const sections = p.content.sections.map((section) => {
    if (!decide || section.id === decide.id || !agreementClaim(section.body || "")) return section;
    const body = (section.body || "")
      .replace(/This page states the terms of service for Split Audio By File Size\.?\s*/gi, "")
      .replace(/By using Split Audio By File Size you agree to these terms\.?\s*/gi, "")
      .replace(/If you do not agree, please stop using the site\.?\s*/gi, "")
      .trim();
    return { ...section, body };
  });
  return (
    <>
      <SiteHeader {...p} />
      <main id="main">
        <Section id="page" level={1} title={p.content.h1}>
          <p className="lead">{p.content.heroText}</p>
        </Section>
          {sections.map((s) => (
            <Section key={s.id} id={s.id} title={s.title} aside={anchor(s)}>
              {(s.body || "").split(/\n\n+/).filter(Boolean).map((para) => <p key={para.slice(0, 48)}>{para.split("[pricing page](/pricing/#manage)").map((text,i) => i ? <span key={i}><a href="/pricing/#manage">pricing page</a>{text}</span> : text)}</p>)}
            </Section>
          ))}
          <p className="return"><a className="text-link" href="/">Back to the splitter</a></p>
      </main>
      <SiteFooter {...p} />
    </>
  );
}
