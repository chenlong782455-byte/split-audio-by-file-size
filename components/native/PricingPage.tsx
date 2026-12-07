'use client';

import { useEffect, useState } from 'react';
import { track } from '../../lib/analytics';
import type { PageProps } from './HomePage';
import { SiteFooter, SiteHeader } from '../site/SiteChrome';
import { renderCopy } from './PageBody';

type Billing = 'monthly' | 'yearly';

const PLANS = [
  {
    id: 'free',
    name: 'Free',
    recommended: false,
    monthly: 0,
    yearly: 0,
    monthIndex: 0,
    yearIndex: 0,
    note: 'One recording at a time. You set the byte cap; every MP3 part is checked against it before download.',
    action: 'split',
  },
  {
    id: 'batch',
    name: 'Batch',
    recommended: true,
    monthly: 3,
    yearly: 30,
    monthIndex: 1,
    yearIndex: 2,
    note: 'Five recordings in one run, each split to the byte cap you set. Save five size presets.',
    action: 'soon',
  },
  {
    id: 'studio',
    name: 'Studio',
    recommended: false,
    monthly: 5,
    yearly: 50,
    monthIndex: 3,
    yearIndex: 4,
    note: 'Twenty recordings in one run, each split to the byte cap you set. Save twenty size presets.',
    action: 'soon',
  },
] as const;

function money(amount: number) {
  return amount === 0 ? '$0' : `$${amount % 1 === 0 ? amount.toFixed(0) : amount.toFixed(2)}`;
}

function monthlyEquivalent(yearly: number) {
  const per = yearly / 12;
  return per % 1 === 0 ? per.toFixed(0) : per.toFixed(2);
}

export default function PricingPage({ route, content, config }: PageProps) {
  useEffect(() => { track('price_view', { where: 'pricing' }); }, []);
  const [billing, setBilling] = useState<Billing>('monthly');
  const comparison = content.sections.find((section) => section.id === 'comparison');
  const table = comparison?.table;
  const plans = content.sections.find((section) => section.id === 'plans');
  const comingSoon = content.sections.find((section) => section.id === 'coming-soon');
  const yearly = billing === 'yearly';

  return (
    <>
      <SiteHeader route={route} config={config} />
      <main id="main" className="pricing-page">
        <article className="page-article pricing-article">
          <header className="page-intro">
            <h1>{content.h1}</h1>
            {content.heroText ? <p className="lede reading">{renderCopy(content.heroText)}</p> : null}
          </header>

          <section className="plans-section" id="plans" aria-labelledby="plans-title">
            <div className="plans-head">
              <h2 id="plans-title">{plans?.title ?? 'Price the file-size split'}</h2>
              <div className="billing-toggle" role="group" aria-label="Billing period">
                <button type="button" aria-pressed={!yearly} onClick={() => setBilling('monthly')}>Monthly</button>
                <button type="button" aria-pressed={yearly} onClick={() => setBilling('yearly')}>Yearly</button>
              </div>
            </div>
            <p className="billing-note">
              {plans?.body ? renderCopy(plans.body) : null}{' '}
              {yearly
                ? 'Yearly is billed once a year, about 17% less than twelve monthly charges.'
                : 'Monthly prices are what you would pay each month. Switch to yearly to see the annual charge.'}
            </p>
            <div className="plan-grid">
              {PLANS.map((plan) => {
                const amount = yearly && plan.yearly > 0 ? Number(monthlyEquivalent(plan.yearly)) : plan.monthly;
                const billed = yearly && plan.yearly > 0 ? `Billed yearly at ${money(plan.yearly)}` : plan.monthly === 0 ? 'Free, no account' : 'Billed monthly';
                return (
                  <article key={plan.id} className={plan.recommended ? 'plan-card recommended' : 'plan-card'} data-shipsite-plan={plan.id}>
                    <div className="plan-card-top">
                      <h3>{plan.name}</h3>
                      {plan.recommended ? <span className="plan-badge">Recommended</span> : null}
                    </div>
                    <p className="plan-price">
                      <span className="plan-amount">{money(amount)}</span>
                      <span className="plan-period">{plan.monthly === 0 ? '' : '/ month'}</span>
                    </p>
                    <p className="plan-billed">{billed}</p>
                    <p className="plan-note">{plan.note}</p>
                    {plan.action === 'split' ? (
                      <a className="button primary plan-cta" href="/">{content.ctas[0]?.label ?? 'Split a recording free'}</a>
                    ) : (
                      <span className="plan-soon">Coming soon</span>
                    )}
                  </article>
                );
              })}
            </div>
          </section>

          {table ? (
            <section className="page-section" id="comparison" aria-labelledby="comparison-title">
              <h2 id="comparison-title">{comparison?.title}</h2>
              {comparison?.body ? <p className="reading">{renderCopy(comparison.body)}</p> : null}
              <div className="table-scroll">
                <table className="limits-table">
                  {table.caption ? <caption>{table.caption}</caption> : null}
                  <thead>
                    <tr>
                      {table.columns.map((column) => <th key={column} scope="col">{column}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {table.rows.map((row) => (
                      <tr key={row.cells[0]}>
                        {row.cells.map((cell, index) => (
                          index === 0
                            ? <th key={cell} scope="row">{cell}</th>
                            : <td key={`${row.cells[0]}-${index}`} data-plan={table.columns[index]}>{cell}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ) : null}

          {content.faq?.length ? (
            <section className="page-section" id="faq" aria-labelledby="faq-title">
              <h2 id="faq-title">{content.sections.find((section) => section.id === 'faq')?.title || 'Pricing questions'}</h2>
              <div className="faq-list">
                {content.faq.map((item) => (
                  <details key={item.question}>
                    <summary>{item.question}</summary>
                    <p>{renderCopy(item.answer)}</p>
                  </details>
                ))}
              </div>
            </section>
          ) : null}

          {comingSoon ? (
            <section className="page-section close-section" id="coming-soon" aria-labelledby="soon-title">
              <h2 id="soon-title">{comingSoon.title}</h2>
              <p className="reading">{renderCopy(comingSoon.body)}</p>
              <p><a className="return-link" href="/">Split a recording free</a></p>
            </section>
          ) : null}
        </article>
      </main>
      <SiteFooter config={config} />
    </>
  );
}

