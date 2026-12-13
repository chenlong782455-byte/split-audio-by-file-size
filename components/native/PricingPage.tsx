"use client";

import { useEffect, useRef, useState } from "react";
import { SiteHeader, SiteFooter } from "../site/SiteChrome";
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
  const ENTRY = "Get Batch — $3/month";
  const cards = [
    { name: "Free", price: "$0", period: "no charge", note: "1 file per run. 0 batch files a month. 0 saved presets. No charge.", cta: "Use the free splitter", href: "/", recommended: false, offer: "", paid: false },
    yearly
      ? { name: "Batch", price: "$2.50", period: "a month, billed $30 yearly", note: "5 files per run, 40 a month, 5 saved presets. Free stays 1 file per run, 0 a month, 0 presets.", cta: ENTRY, href: "", recommended: true, offer: "batch-yearly", paid: true }
      : { name: "Batch", price: "$3", period: "billed monthly", note: "5 files per run, 40 a month, 5 saved presets. Free stays 1 file per run, 0 a month, 0 presets.", cta: ENTRY, href: "", recommended: true, offer: "batch-monthly", paid: true },
    yearly
      ? { name: "Studio", price: "$4.17", period: "a month, billed $50 yearly", note: "20 files per run, 160 a month, 20 saved presets. Free stays 1 file per run, 0 a month, 0 presets. Studio itself is $50 a year.", cta: ENTRY, href: "", recommended: false, offer: "studio-yearly", paid: true }
      : { name: "Studio", price: "$5", period: "billed monthly", note: "20 files per run, 160 a month, 20 saved presets. Free stays 1 file per run, 0 a month, 0 presets. Studio itself is $5 a month.", cta: ENTRY, href: "", recommended: false, offer: "studio-monthly", paid: true },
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
            <div className="plan-grid" ref={gridRef}>
              {cards.map((card) => (
                <article key={card.name} className={card.recommended ? "plan recommended" : "plan"} data-offer={card.offer || undefined} data-shipsite-paywall={card.offer && qualified[card.offer] ? "" : undefined} data-shipsite-moment={card.offer && qualified[card.offer] ? "page" : undefined} data-shipsite-offer={card.offer && qualified[card.offer] ? card.offer : undefined}>
                  <h3>{card.name}{card.recommended ? <span className="mark"> Recommended</span> : null}</h3>
                  <p className="price"><strong>{card.price}</strong> <span>{card.period}</span></p>
                  <p>{card.note}</p>
                  {card.paid
                    ? <a className="btn" href="/pricing/#plans" data-shipsite-cta data-shipsite-moment="page" data-shipsite-offer={card.offer}>{card.cta}</a>
                    : <a className="btn" href={card.href}>{card.cta}</a>}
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
