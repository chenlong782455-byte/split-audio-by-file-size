'use client';

import { useEffect, useState } from 'react';
import { SiteHeader, SiteFooter } from '../site/SiteChrome';
import { uiStringsFor } from '../../lib/ui-strings';
import type { PageProps } from './HomePage';
import { PageSections, renderCopy } from './PageBody';

type Me = { signedIn?: boolean; email?: string; plan?: string; remaining?: number | null };

export default function AccountPage({ route, content, config }: PageProps) {
  const s = uiStringsFor("en");
  const [me, setMe] = useState<Me | null>(null);

  useEffect(() => {
    fetch('/api/auth/me')
      .then((response) => response.json())
      .then((body: Me) => setMe(body))
      .catch(() => setMe({ signedIn: false }));
  }, []);

  async function logout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    setMe({ signedIn: false });
  }

  return (
    <>
      <SiteHeader route={route} config={config} />
      <main id="main">
        <article className="page-article">
          <header className="page-intro">
            <h1>{content.h1}</h1>
            {content.heroText && <p className="lede reading">{renderCopy(content.heroText)}</p>}
          </header>
          {me?.signedIn ? (
            <div className="account-card" data-shipsite-plan={me.plan ?? 'free'}>
              <p>{me.email}</p>
              <p>{s.plan}: {me.plan ?? s.free}{me.remaining != null ? ` · ${s.remaining}: ${me.remaining}` : ''}</p>
              <p>{s.manageBilling} is not open yet.</p>
              <button className="secondary" type="button" onClick={logout}>{s.signOut}</button>
            </div>
          ) : (
            <p><a className="primary button-link" href="/">{s.split}</a></p>
          )}
          <PageSections content={content} />
        </article>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
