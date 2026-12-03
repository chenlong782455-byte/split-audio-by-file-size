'use client';

import { useEffect, useState } from 'react';
import { SiteHeader, SiteFooter } from '../site/SiteChrome';
import { uiStringsFor } from '../../lib/ui-strings';
import type { PageProps } from './HomePage';
import { PageSections, renderCopy } from './PageBody';

type PlanState = { plan?: string; remaining?: number | null; status?: string };

export default function CheckoutReturnPage({ route, content, config }: PageProps) {
  const s = uiStringsFor("en");
  const [state, setState] = useState<PlanState | null>(null);

  useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    const session = query.get('session_id') ?? '';
    fetch(`/api/pay/return${session ? `?session_id=${encodeURIComponent(session)}` : ''}`)
      .then((response) => response.json())
      .then((body: PlanState) => setState(body))
      .catch(() => setState({ status: 'unknown' }));
  }, []);

  return (
    <>
      <SiteHeader route={route} config={config} />
      <main id="main">
        <article className="page-article">
          <header className="page-intro">
            <h1>{content.h1}</h1>
            {content.heroText && <p className="lede reading">{renderCopy(content.heroText)}</p>}
          </header>
          <p className="plan-mark" data-shipsite-plan={state?.plan ?? 'free'} role="status">
            {state ? `${s.plan}: ${state.plan ?? s.free}${state.remaining != null ? ` · ${s.remaining}: ${state.remaining}` : ''}` : s.checkingPlan}
          </p>
          <p><a className="primary button-link" href="/">{s.backToSplitter}</a></p>
          <PageSections content={content} />
        </article>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
