"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import type { NativeRouteProps } from "../native/registry";

type Props = Pick<NativeRouteProps, "config" | "route"> & { currentPath?: string };

export function SiteHeader({ config, route, currentPath }: Props) {
  const [open, setOpen] = useState(false);
  const path = usePathname() || currentPath || route.path;
  const guides = (config.footerGroups ?? []).find((g) => g.title === "Guides")?.links ?? [];
  return (
    <>
    <a className="skip" href="#main">Skip to content</a>
    <header className="site-header" data-surface="light" style={{ background: "#fff9fb", color: "#301321" }}>
      <div className="bar">
        <a href="/" className="brand" style={{ color: "#301321", backgroundColor: "#fff9fb" }}>
          <img src={config.brandLogo || "/brand/logo.svg"} alt="" width={28} height={28} />
          <span>{config.brandName}</span>
        </a>
        <nav className="desk" aria-label="Primary" style={{ background: "#fff9fb", color: "#301321" }}>
          {config.nav.map((n) => (
            <a href={n.href} key={n.href} style={{ color: "#301321", background: "#fff9fb" }} aria-current={path === n.href ? "page" : undefined}>{n.label}</a>
          ))}
          {guides.length ? (
            <details className="guides">
              <summary>Guides</summary>
              <div>
                {guides.map((n) => (
                  <a href={n.href} key={n.href} style={{ color: "#301321", background: "#fff9fb" }} aria-current={path === n.href ? "page" : undefined}>{n.label}</a>
                ))}
              </div>
            </details>
          ) : null}
        </nav>
        <a className="header-cta" href="/#tool" style={{ color: "#301321", background: "#fff9fb" }}>Split recording</a>
        <button type="button" className="menu-btn" aria-expanded={open} aria-controls="phone-menu" onClick={() => setOpen((v) => !v)}>
          {open ? "Close" : "Menu"}
        </button>
      </div>
      {open ? (
        <nav id="phone-menu" className="phone-menu" aria-label="Mobile">
          {config.nav.map((n) => (
            <a href={n.href} key={n.href} style={{ color: "#301321", background: "#fff9fb" }} aria-current={path === n.href ? "page" : undefined}>{n.label}</a>
          ))}
          {guides.map((n) => (
            <a href={n.href} key={n.href} style={{ color: "#301321", background: "#fff9fb" }} aria-current={path === n.href ? "page" : undefined}>{n.label}</a>
          ))}
          <a href="/contact/" style={{ color: "#301321", background: "#fff9fb" }}>Contact</a>
        </nav>
      ) : null}
    </header>
    </>
  );
}

export function SiteFooter({ config }: Props) {
  return (
    <footer className="site-footer" style={{ background: "#301321", color: "#fff9fb" }}>
      <div className="foot">
        {(config.footerGroups ?? []).map((g) => (
          <div key={g.title} style={{ background: "#301321", color: "#fff9fb" }}>
            <strong style={{ color: "#fff9fb" }}>{g.title}</strong>
            {g.links.map((n) => <a key={n.href} href={n.href} style={{ color: "#fff9fb", backgroundColor: "#301321", WebkitTextFillColor: "#fff9fb" }}>{n.label}</a>)}
          </div>
        ))}
      <p className="foot-note">{config.footerNote}</p>
        <a className="shipsite" href="https://shipsite.ai" style={{ color: "#fff9fb", backgroundColor: "#301321", WebkitTextFillColor: "#fff9fb" }}>Built with ShipSite</a>
      </div>
    </footer>
  );
}
