'use client';

import { useState, type FormEvent } from 'react';
import { SiteHeader, SiteFooter } from '../site/SiteChrome';
import { uiStringsFor } from '../../lib/ui-strings';
import type { PageProps } from './HomePage';
import { PageSections, renderCopy } from './PageBody';

export default function ContactPage({ route, content, config }: PageProps) {
  const s = uiStringsFor("en");
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setBusy(true);
    setStatus(s.sending);
    try {
      const response = await fetch('/api/_site/contact', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          email: String(data.get('email') ?? ''),
          message: String(data.get('message') ?? ''),
          name: String(data.get('name') ?? ''),
          path: '/contact/',
        }),
      });
      setStatus(response.ok ? s.messageStored : s.messageFailed);
      if (response.ok) form.reset();
    } catch {
      setStatus(s.messageFailed);
    } finally {
      setBusy(false);
    }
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
          <form className="contact-form" data-shipsite-contact onSubmit={onSubmit}>
            <label>
              {s.yourEmail}
              <input type="email" name="email" required autoComplete="email" />
            </label>
            <label>
              {s.yourName}
              <input type="text" name="name" autoComplete="name" />
            </label>
            <label>
              {s.yourMessage}
              <textarea name="message" required rows={6} />
            </label>
            <button className="primary" type="submit" aria-busy={busy}>{s.sendMessage}</button>
            <p data-shipsite-status role="status" aria-live="polite">{status}</p>
          </form>
          <PageSections content={content} />
        </article>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
