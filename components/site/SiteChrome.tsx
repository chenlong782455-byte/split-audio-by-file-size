"use client";

import { useState } from "react";
import type { NativeRouteProps } from "../native/registry";

type Props = Pick<NativeRouteProps, "config" | "route">;

export function SiteHeader({ config, route }: Props) {
  const [open, setOpen] = useState(false);
  const guides = (config.footerGroups ?? []).find((g) => g.title === "Guides")?.links ?? [];
  return (
    <header className="site-header">
      <a className="skip" href="#main">Skip to content</a>
      <div className="bar">
        <a href="/" className="brand">
          <img src={config.brandLogo || "/brand/logo.svg"} alt="" width={28} height={28} />
          <span>{config.brandName}</span>
        </a>
        <nav className="desk" aria-label="Primary">
          {config.nav.map((n) => (
            <a href={n.href} key={n.href} aria-current={route.path === n.href ? "page" : undefined}>{n.label}</a>
          ))}
          {guides.length ? (
            <details className="guides">
              <summary>Guides</summary>
              <div>
                {guides.map((n) => (
                  <a href={n.href} key={n.href} aria-current={route.path === n.href ? "page" : undefined}>{n.label}</a>
                ))}
              </div>
            </details>
          ) : null}
        </nav>
        <a className="header-cta" href="/#tool">Split recording</a>
        <button type="button" className="menu-btn" aria-expanded={open} aria-controls="phone-menu" onClick={() => setOpen((v) => !v)}>
          {open ? "Close" : "Menu"}
        </button>
      </div>
      {open ? (
        <nav id="phone-menu" className="phone-menu" aria-label="Mobile">
          {config.nav.map((n) => (
            <a href={n.href} key={n.href} aria-current={route.path === n.href ? "page" : undefined}>{n.label}</a>
          ))}
          {guides.map((n) => (
            <a href={n.href} key={n.href} aria-current={route.path === n.href ? "page" : undefined}>{n.label}</a>
          ))}
          <a href="/contact/">Contact</a>
        </nav>
      ) : null}
    </header>
  );
}

export function SiteFooter({ config }: Props) {
  return (
    <footer className="site-footer">
      <div className="foot">
        {(config.footerGroups ?? []).map((g) => (
          <div key={g.title}>
            <strong>{g.title}</strong>
            {g.links.map((n) => <a key={n.href} href={n.href}>{n.label}</a>)}
          </div>
        ))}
      </div>
      <p className="note">{config.footerNote}</p>
      <a className="shipsite" href="https://shipsite.ai">Built with ShipSite</a>
    </footer>
  );
}
