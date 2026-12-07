'use client';
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import type { SiteConfig } from '../../lib/site-config';
import { en } from '../../lib/ui-strings';
import { flushEvents, installShipsiteFunnel, track } from '../../lib/analytics';

function BrandMark() {
  return <svg className="brand-mark" width="34" height="34" viewBox="0 0 64 64" aria-hidden="true"><path fill="currentColor" d="M8 12h48L43 25H21zm0 16h35v11H8zm13 14h35L43 55H8z" /></svg>;
}

export function SiteHeader({ config, route, currentPath }: { config: SiteConfig; route?: { path: string }; currentPath?: string }) {
  const [open, setOpen] = useState(false);
  const pathname = currentPath || route?.path || usePathname();
  useEffect(() => {
    setOpen(false);
    const referrerHost = (() => {
      if (!document.referrer) return '';
      try { return new URL(document.referrer).host; } catch { return ''; }
    })();
    const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
    const entrance = (referrerHost === '' || referrerHost !== location.host) && navigation?.type !== 'reload';
    track('page_view', { entrance });
    installShipsiteFunnel(track);
    window.addEventListener('pagehide', flushEvents);
    return () => window.removeEventListener('pagehide', flushEvents);
  }, [pathname]);
  return <>
    <a className="skip-link" href="#main">{en.skipToContent}</a>
    <header className={pathname === "/pricing/" ? "site-header pricing-header" : "site-header"}><div className="header-inner">
      <a className="brand" href="/" aria-label={`${config.brandName} home`} onClick={() => setOpen(false)}>{config.brandLogo ? <img className="brand-logo" src={config.brandLogo} alt="" width={34} height={34} /> : <BrandMark />}<span>{config.brandName}</span></a>
      <button className="menu-toggle" type="button" aria-expanded={open} aria-controls="site-navigation" onClick={() => setOpen(!open)}>{open ? en.closeMenu : en.menu}</button>
      <nav id="site-navigation" className={`site-nav${open ? ' open' : ''}`} aria-label="Main navigation">
        {config.nav.map(item => <a key={item.href} href={item.href} aria-current={pathname === item.href ? 'page' : undefined} onClick={() => setOpen(false)}>{item.label}</a>)}
      </nav>
    </div></header>
  </>;
}

export function SiteFooter({ config }: { config: SiteConfig }) {
  return <footer className="site-footer"><div className="footer-inner">
    <div className="footer-brand"><a className="brand" href="/"><BrandMark /><span>{config.brandName}</span></a><p>{config.footerNote}</p></div>
    <div className="footer-groups">{(config.footerGroups ?? []).map(group => <div key={group.title}><h2>{group.title}</h2>{group.links.map(link => <a key={link.href} href={link.href}>{link.label}</a>)}</div>)}</div>
  </div><div className="footer-small"><span>© {new Date().getFullYear()} {config.brandName}</span><span><a href="/privacy/">Privacy</a> · <a href="/terms/">Terms</a> · <a href="https://shipsite.ai" rel="noopener">Built with ShipSite</a></span></div></footer>;
}
