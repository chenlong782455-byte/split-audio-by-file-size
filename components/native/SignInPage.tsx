'use client';

import { useEffect, useState } from 'react';
import { SiteHeader, SiteFooter } from '../site/SiteChrome';
import { uiStringsFor } from '../../lib/ui-strings';
import type { PageProps } from './HomePage';
import { PageSections, renderCopy } from './PageBody';

export default function SignInPage({ route, content, config }: PageProps) {
  const s = uiStringsFor("en");
  const [ready, setReady] = useState<boolean | null>(null);

  useEffect(() => {
    let gone = false;
    fetch('/api/auth/config')
      .then((response) => response.json())
      .then((body: { sign_in_ready?: boolean }) => {
        if (!gone) setReady(body.sign_in_ready === true);
      })
      .catch(() => {
        if (!gone) setReady(false);
      });
    return () => { gone = true; };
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
          <div className="signin-action">
            <p className="soon">{ready === false ? s.signInSoon : s.signInSoon}</p>
            <a className="primary button-link" href="/">{s.split}</a>
          </div>
          <PageSections content={content} />
        </article>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
