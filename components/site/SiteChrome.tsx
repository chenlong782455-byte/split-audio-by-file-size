"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import type { NativeRouteProps } from "../native/registry";
import { SiteEvents } from "../SiteEvents";
import { AccountArea } from "../AccountArea";
import { trackPageView } from "../../lib/analytics";

type Props = Pick<NativeRouteProps, "config" | "route"> & { currentPath?: string };

const barInk = {
  color: "#301321",
  backgroundColor: "#fff9fb",
  backgroundImage: "linear-gradient(#fff9fb, #fff9fb)",
  colorScheme: "light" as const,
  forcedColorAdjust: "none" as const,
};

const linkInk = {
  ...barInk,
  WebkitTextFillColor: "#301321",
};

export function SiteHeader({ config, route, currentPath }: Props) {
  const [open, setOpen] = useState(false);
  const path = usePathname() || currentPath || route.path;
  useEffect(() => { trackPageView(); }, [path]);
  const guides = (config.footerGroups ?? []).find((g) => g.title === "Guides")?.links ?? [];
  return (
    <>
    <a className="skip" href="#main">Skip to content</a>
    <SiteEvents />
    <header className="site-header" data-surface="light" style={{ backgroundColor: "#fff9fb", backgroundImage: "linear-gradient(#fff9fb,#fff9fb)", color: "#301321", colorScheme: "light only" }}>
      <div className="bar" style={{ backgroundColor: "#fff9fb", backgroundImage: "linear-gradient(#fff9fb,#fff9fb)", color: "#301321", colorScheme: "light only" }}>
        <a href="/" className="brand" style={linkInk}>
          <img src={config.brandLogo || "/brand/logo.svg"} alt="" width={28} height={28} />
          <span>{config.brandName}</span>
        </a>
        <nav className="desk" aria-label="Primary" style={{ backgroundColor: "#fff9fb", backgroundImage: "linear-gradient(#fff9fb,#fff9fb)", color: "#301321", colorScheme: "light only" }}>
          {config.nav.map((n) => (
            <a href={n.href} key={n.href} style={linkInk} aria-current={path === n.href ? "page" : undefined}>{n.label}</a>
          ))}
          {guides.length ? (
            <details className="guides">
              <summary style={linkInk}>Guides</summary>
              <div style={{ backgroundColor: "#fff9fb", backgroundImage: "linear-gradient(#fff9fb,#fff9fb)", color: "#301321" }}>
                {guides.map((n) => (
                  <a href={n.href} key={n.href} style={linkInk} aria-current={path === n.href ? "page" : undefined}>{n.label}</a>
                ))}
              </div>
            </details>
          ) : null}
        </nav>
        <AccountArea labels={{ signIn: "Sign in with Google" }} />
        <button type="button" className="menu-btn" style={linkInk} aria-expanded={open} aria-controls="phone-menu" onClick={() => setOpen((v) => !v)}>
          {open ? "Close" : "Menu"}
        </button>
      </div>
      {open ? (
        <nav id="phone-menu" className="phone-menu" aria-label="Mobile" style={{ backgroundColor: "#fff9fb", backgroundImage: "linear-gradient(#fff9fb,#fff9fb)", color: "#301321" }}>
          {config.nav.map((n) => (
            <a href={n.href} key={n.href} style={linkInk} aria-current={path === n.href ? "page" : undefined}>{n.label}</a>
          ))}
          {guides.map((n) => (
            <a href={n.href} key={n.href} style={linkInk} aria-current={path === n.href ? "page" : undefined}>{n.label}</a>
          ))}
          <a href="/contact/" style={linkInk}>Contact</a>
          <AccountArea layout="list" labels={{ signIn: "Sign in with Google" }} />
        </nav>
      ) : null}
    </header>
    </>
  );
}

export function SiteFooter({ config }: Props) {
  return (
    <>
    <SiteEvents />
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
    </>
  );
}
