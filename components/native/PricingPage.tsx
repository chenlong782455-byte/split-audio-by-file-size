"use client";

import { useEffect, useRef, useState } from "react";
import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import { Closing, Section } from "../Layout";
import type { NativeRouteProps } from "./registry";
import { FaqList, ProseSection } from "./Prose";
import "./funnel";

export default function PricingPage(p: NativeRouteProps) {
  const [yearly, setYearly] = useState(false);
  const [qualified, setQualified] = useState<Record<string, true>>({});
  const gridRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const grid = gridRef.current;
    if (!grid || typeof IntersectionObserver === "undefined") return;
    const seen = new Set<string>();
    const held = new Map<Element, number>();
    const qualify = (offer: string) => {
      if (seen.has(offer)) return;
      seen.add(offer);
      setQualified((current) => current[offer] ? current : { ...current, [offer]: true });
    };
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        const offer = entry.target.getAttribute("data-offer") || "";
        if (!offer || seen.has(offer)) continue;
        const enough = entry.isIntersecting && entry.intersectionRatio >= 0.5;
        const timer = held.get(entry.target);
        if (enough && timer == null) {
          held.set(entry.target, window.setTimeout(() => {
            held.delete(entry.target);
            const box = entry.target.getBoundingClientRect();
            const visible = Math.max(0, Math.min(box.bottom, window.innerHeight) - Math.max(box.top, 0));
            if (box.height > 0 && visible / box.height >= 0.5) qualify(offer);
          }, 1000));
        } else if (!enough && timer != null) {
          window.clearTimeout(timer);
          held.delete(entry.target);
        }
      }
    }, { threshold: [0, 0.5, 1] });
    grid.querySelectorAll("[data-offer]").forEach((card) => observer.observe(card));
    return () => {
      held.forEach((timer) => window.clearTimeout(timer));
      observer.disconnect();
    };
  }, [yearly]);
  const plans = p.content.sections.find((s) => s.id === "plans");
  const rest = p.content.sections.filter((s) => s.id !== "plans");
  const [ready, setReady] = useState(false);
  useEffect(() => {
    fetch('/api/pay/status', { cache: 'no-store' }).then(r => r.json()).then(status => {
      setReady(status.keysBound && status.ready === true && ['test','live'].includes(status.mode));
    }).catch(() => setReady(false));
  }, []);
  const cardsFor = (yearly: boolean) => [
    { name: "Free", price: "$0", period: "no charge", note: "Set a byte cap, split one recording, and download the parts. Nothing is stored.", cta: "Use the free splitter", href: "/", recommended: false, offer: "", paid: false },
    yearly
      ? { name: "Batch", price: "$2.50", period: "a month, billed $30 yearly", note: "Save the byte cap you reuse, then run a set without resetting it each time. One yearly invoice.", cta: "Get Batch — $30/year", href: "", recommended: true, offer: "batch-yearly", paid: true }
      : { name: "Batch", price: "$3", period: "billed monthly", note: "Save the byte cap you reuse, then run a set without resetting it each time.", cta: "Get Batch — $3/month", href: "", recommended: true, offer: "batch-monthly", paid: true },
    yearly
      ? { name: "Studio", price: "$4.17", period: "a month, billed $50 yearly", note: "Keep a library of caps for different recipients and run the whole set in one pass. One yearly invoice.", cta: "Get Studio — $50/year", href: "", recommended: false, offer: "studio-yearly", paid: true }
      : { name: "Studio", price: "$5", period: "billed monthly", note: "Keep a library of caps for different recipients and run the whole set in one pass.", cta: "Get Studio — $5/month", href: "", recommended: false, offer: "studio-monthly", paid: true },
  ];
  const tier = (offer: string) => offer.replace("-monthly", "").replace("-yearly", "-annual");
  return (
    <>
      <SiteHeader {...p} />
      <main id="main">
        <Section>
          <h1>{p.content.h1}</h1>
          <p className="lead">{p.content.heroText}</p>
          <p><strong>Five recordings, one byte cap.</strong> Free takes five separate runs. Based on plan limits, Batch would take one run instead of five. That comparison is an estimate, not a batch test.</p>
          <p><strong>Measured on one recording:</strong> the public-domain Gettysburg Address (LibriVox) produced nine MP3s, the largest 351,921 bytes. <a href="/#splitter">Open the free splitter</a>, load the sample, enter <strong>500000</strong> in Maximum bytes per part and split at 128 kbps. Check each file against the cap.</p>
        </Section>
            <Section
              id="plans"
              title={plans?.title || "Choose a plan"}
              aside={
            <table>
              <caption>What each plan is for</caption>
              <thead>
                <tr><th scope="col">Plan</th><th scope="col">Charge</th><th scope="col">Use it when</th></tr>
              </thead>
              <tbody>
                <tr><th scope="row">Free</th><td>$0</td><td>One recording, no sign-in</td></tr>
                <tr><th scope="row">Batch</th><td>$3 / month or $30 / year</td><td>A set, without repeating the steps</td></tr>
                <tr><th scope="row">Studio</th><td>$5 / month or $50 / year</td><td>Larger sets in one pass</td></tr>
              </tbody>
            </table>
              }
            >
              {plans?.body ? <p>{plans.body}</p> : null}
              <div className="period" role="group" aria-label="Billing period">
              <button type="button" aria-pressed={!yearly} onClick={() => setYearly(false)}>Monthly</button>
              <button type="button" aria-pressed={yearly} onClick={() => setYearly(true)}>Yearly</button>
            </div>
            <div className="plan-grid" ref={gridRef}>
              {[...cardsFor(false), ...cardsFor(true).slice(1)].map((card) => (
                <article key={card.offer || card.name} style={card.paid && card.offer.endsWith("yearly") !== yearly ? { display: "none" } : undefined} className={card.recommended ? "plan recommended" : "plan"} data-offer={card.offer || undefined} data-shipsite-paywall={card.offer && qualified[card.offer] ? "" : undefined} data-shipsite-moment={card.offer && qualified[card.offer] ? "page" : undefined} data-shipsite-offer={card.offer && qualified[card.offer] ? card.offer : undefined}>
                  <h3>{card.name}{card.recommended ? <span className="mark"> Recommended</span> : null}</h3>
                  <p className="price"><strong>{card.price}</strong> <span>{card.period}</span></p>
                  <p>{card.note}</p>
                  {card.paid
                    ? <a className="btn" data-shipsite-checkout="" data-product={tier(card.offer)} href={`/api/pay/checkout?plan=${tier(card.offer)}`} aria-disabled={!ready} onClick={event => { if (!ready) event.preventDefault(); }}>{card.cta}</a>
                    : <a className="btn" href={card.href}>{card.cta}</a>}
                </article>
              ))}
            </div>
            <p id="manage"><a data-shipsite-billing-portal="true" href="/api/pay/portal">Manage or cancel subscription</a></p>
            </Section>
          {rest.map((s) => <ProseSection key={s.id} section={s} />)}
          <FaqList faq={p.content.faq?.map(item => ({
            ...item,
            answer: item.answer.replace("Manage or cancel subscription on this page (/api/pay/portal)", "[Manage or cancel subscription](/api/pay/portal) on this page"),
          }))} />
          <Closing
            id="start"
            title="Split the recording"
            line="Add the recording, set the byte cap, and check each part before you send it."
            action={<a className="btn" href="/#splitter">Add a recording to split</a>}
          />
      </main>
      <SiteFooter {...p} />
    </>
  );
}
