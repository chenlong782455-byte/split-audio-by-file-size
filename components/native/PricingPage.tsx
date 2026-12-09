"use client";

import { useState } from "react";
import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import type { NativeRouteProps } from "./registry";
import { FaqList, ProseSection } from "./Prose";

export default function PricingPage(p: NativeRouteProps) {
  const [yearly, setYearly] = useState(false);
  const plans = p.content.sections.find((s) => s.id === "plans");
  const rest = p.content.sections.filter((s) => s.id !== "plans");
  const cards = [
    { name: "Free", price: "$0", period: "no charge", note: "Prepare an individual recording without signing in.", cta: "Use the free splitter", href: "/", recommended: false },
    yearly
      ? { name: "Batch", price: "$2.50", period: "a month, billed $30 yearly", note: "Save about 17%. Reuse the same workflow throughout the year.", cta: "Coming soon", href: "", recommended: true }
      : { name: "Batch", price: "$3", period: "billed monthly", note: "Prepare a set of recordings without repeating the same steps.", cta: "Coming soon", href: "", recommended: true },
    yearly
      ? { name: "Studio", price: "$4.17", period: "a month, billed $50 yearly", note: "Save about 17%. Choose one annual bill for recurring larger sets.", cta: "Coming soon", href: "", recommended: false }
      : { name: "Studio", price: "$5", period: "billed monthly", note: "Prepare larger sets without breaking them into small batches.", cta: "Coming soon", href: "", recommended: false },
  ];
  return (
    <>
      <SiteHeader {...p} />
      <main id="main">
        <section className="first narrow">
          <h1>{p.content.h1}</h1>
          <p>{p.content.heroText}</p>
        </section>
        <div className="page">
          <section className="block" id="plans">
            <h2>{plans?.title}</h2>
            <p>{plans?.body}</p>
            <div className="period" role="group" aria-label="Billing period">
              <button type="button" aria-pressed={!yearly} onClick={() => setYearly(false)}>Monthly</button>
              <button type="button" aria-pressed={yearly} onClick={() => setYearly(true)}>Yearly</button>
            </div>
            <div className="plan-grid">
              {cards.map((card) => (
                <article key={card.name} className={card.recommended ? "plan recommended" : "plan"}>
                  <h3>{card.name}{card.recommended ? <span className="mark"> Recommended</span> : null}</h3>
                  <p className="price"><strong>{card.price}</strong> <span>{card.period}</span></p>
                  <p>{card.note}</p>
                  {card.href
                    ? <a className="btn" href={card.href}>{card.cta}</a>
                    : <p className="soon" role="status">{card.cta}</p>}
                </article>
              ))}
            </div>
          </section>
          {rest.map((s) => <ProseSection key={s.id} section={s} />)}
          <FaqList faq={p.content.faq} />
        </div>
      </main>
      <SiteFooter {...p} />
    </>
  );
}
