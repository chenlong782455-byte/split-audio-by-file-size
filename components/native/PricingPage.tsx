'use client';
import { useState } from 'react';
import { SiteHeader, SiteFooter } from '../site/SiteChrome';
import { uiStringsFor } from '../../lib/ui-strings';
import type { PageProps } from './HomePage';
import { PageSections, renderCopy, sectionItems } from './PageBody';


const PLANS = [
  { id: 'batch', month: 'batch', year: 'batch-year', name: 'Batch', monthPrice: '$3', yearPrice: '$2.50', monthNote: '/month', yearNote: 'a month, billed $30 a year', yearSave: 'Save 17%', benefit: 'A month of repeated batches without rebuilding the limit each time.', includes: ['40 recordings a month', '5 recordings in one batch', '5 saved presets', 'Cancel anytime'] },
  { id: 'studio', month: 'studio', year: 'studio-year', name: 'Studio', monthPrice: '$5', yearPrice: '$4.17', monthNote: '/month', yearNote: 'a month, billed $50 a year', yearSave: 'Save 17%', benefit: 'A larger monthly allowance for a regular recording workflow.', includes: ['160 recordings a month', '20 recordings in one batch', '20 saved presets', 'Cancel anytime'] },
];

export default function PricingPage({ route, content, config }: PageProps) {
  const s = uiStringsFor('en');
  const [period, setPeriod] = useState<'month' | 'year'>('month');
  const byId = new Map(content.sections.map((section) => [section.id, section]));
  const plans = byId.get('plans');
  const table = byId.get('comparison');
  const rows = (table ? sectionItems(table) : []) as { feature?: string; free?: string; batch?: string; studio?: string }[];
  const ordered = (content.sections ?? []).filter((section) => section.id !== 'plans' && section.id !== 'comparison');
  return (
    <>
      <SiteHeader route={route} config={config} />
      <main id="main">
        <article className="page-article pricing-page">
          <header className="page-intro"><div className="wrap reading"><h1>{content.h1}</h1>{content.heroText && <p className="lede">{renderCopy(content.heroText)}</p>}</div></header>
          {plans ? <section className="copy-section" id="plans"><div className="wrap">
            <h2>{plans.title}</h2>
            <div className="billing-toggle" role="group" aria-label={s.billing}>
              <button type="button" aria-pressed={period === 'month'} onClick={() => setPeriod('month')}>{s.monthly}</button>
              <button type="button" aria-pressed={period === 'year'} onClick={() => setPeriod('year')}>{s.yearly}</button>
            </div>
            <div className="price-grid">
              <article className="price-card">
                <h3>{s.free}</h3>
                <p className="price-figure"><strong>$0</strong></p>
                <p>{s.freeBenefit}</p>
                <ul>{s.freeIncludes.map((item) => <li key={item}>{item}</li>)}</ul>
                <a className="button secondary" href="/#splitter">{s.splitRecording}</a>
              </article>
              {PLANS.map((plan) => (
                <article className={`price-card${plan.id === 'batch' ? ' featured' : ''}`} key={plan.id}>
                  <h3>{plan.name}</h3>
                  <p className="price-figure"><strong>{period === 'month' ? plan.monthPrice : plan.yearPrice}</strong> <span>{period === 'month' ? plan.monthNote : plan.yearNote}</span></p>
                  {period === 'year' && <p className="save-line">{plan.yearSave}</p>}
                  <p>{plan.benefit}</p>
                  <ul>{plan.includes.map((item) => <li key={item}>{item}</li>)}</ul>
                  <p className="soon">Coming soon. Paid plans are not open yet.</p>
                </article>
              ))}
            </div>
          </div></section> : null}
          {table ? <section className="copy-section" id="comparison"><div className="wrap">
            <h2>{table.title}</h2>
            <div className="table-scroll"><table><thead><tr><th scope="col">{s.feature}</th><th scope="col">{s.free}</th><th scope="col">Batch</th><th scope="col">Studio</th></tr></thead>
              <tbody>{rows.map((row) => <tr key={row.feature}><th scope="row">{row.feature}</th><td>{row.free}</td><td>{row.batch}</td><td>{row.studio}</td></tr>)}</tbody>
            </table></div>
          </div></section> : null}
          <PageSections content={{ ...content, sections: ordered }} />
        </article>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
