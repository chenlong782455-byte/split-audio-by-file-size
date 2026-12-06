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
    note: 'No account or watermark. Get all verified MP3 parts, individually or together in a ZIP.',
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
    note: 'For weekly interview deliveries. Five recordings per run, 40 batch files a month, five saved presets.',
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
    note: 'For frequent deliveries when recordings pile up. Twenty recordings per run, 160 batch files a month, twenty saved presets.',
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
              <h2 id="plans-title">Choose a plan</h2>
              <div className="billing-toggle" role="group" aria-label="Billing period">
                <button type="button" aria-pressed={!yearly} onClick={() => setBilling('monthly')}>Monthly</button>
                <button type="button" aria-pressed={yearly} onClick={() => setBilling('yearly')}>Yearly</button>
              </div>
            </div>
            <p className="billing-note">
              {yearly
                ? 'Yearly is billed once a year. Batch is $30 a year and Studio is $50 a year, about 17% less than twelve monthly charges.'
                : 'Monthly prices are what you would pay each month. Switch to yearly to see the annual charge.'}
            </p>
            <div className="plan-grid">
              {PLANS.map((plan, index) => {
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
                    <p className="plan-note">{plans?.items?.[yearly ? plan.yearIndex : plan.monthIndex]?.body ?? plan.note}</p>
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

          <section className="page-section" id="by-file-size" aria-labelledby="size-title">
            <h2 id="size-title">Price by the file-size cap, not by minutes</h2>
            <p className="reading">The tool splits one recording into ordered MP3 parts that each fit the byte limit you type. A 25 MB transcription cap on a two-hour interview is the same job as a 10 MB email cap on a short memo: the price does not change with the recording’s length or with how many parts come out.</p>
            <div className="size-grid">
              <article className="size-card">
                <h3>Free, one recording</h3>
                <p>Type any cap the splitter accepts, from a few kilobytes up to the largest limit on the tool. You get every verified part, one by one or in a ZIP. No account, no watermark, no charge for a bigger file.</p>
              </article>
              <article className="size-card">
                <h3>Batch, five at one cap</h3>
                <p>Reuse the same byte limit across five recordings in a run, with 40 batch files a month and five saved presets. The $3 monthly or $30 yearly charge is for that capacity, not a rate per megabyte.</p>
              </article>
              <article className="size-card">
                <h3>Studio, twenty at one cap</h3>
                <p>The same per-file size check, for weeks when interviews pile up: 20 recordings a run, 160 batch files a month, 20 saved presets. $5 a month, or $50 a year.</p>
              </article>
            </div>
            <p className="reading">A worked case: a 90-minute WAV against a 25 MB cap might become four MP3s. On Free you split that one recording and download the parts. Batch and Studio do not make those parts smaller or cleaner. They let you keep the 25 MB cap as a preset and run the next interviews without retyping it.</p>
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
                            : <td key={`${row.cells[0]}-${index}`}>{cell}</td>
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
              <h2 id="faq-title">Billing questions</h2>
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

