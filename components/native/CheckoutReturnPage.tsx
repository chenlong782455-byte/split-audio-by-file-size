"use client";

import Link from "next/link";
import type { PageContent, SiteConfig } from "../../lib/content";
import { uiStringsFor } from "../../lib/ui-strings";
import { PageSections, renderCopy } from "./PageBody";

export default function CheckoutReturnPage({ content, config }: { content: PageContent; config: SiteConfig }) {
  const s = uiStringsFor(config.language);
  return (
    <article className="sheet">
      <header className="sheet-head">
        <h1>{content.h1}</h1>
        <p className="lede reading">{renderCopy(content.heroText ?? "")}</p>
      </header>
      <section className="account-panel" aria-labelledby="return-status-title">
        <h2 id="return-status-title">{s.checkoutFailed}</h2>
        <p>{s.freeBenefit}</p>
        <p>
          <Link href="/">{s.freeAction}</Link>
        </p>
      </section>
      <PageSections content={content} />
    </article>
  );
}
