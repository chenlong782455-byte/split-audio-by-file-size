"use client";

import { useState } from "react";
import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import { Section } from "../Layout";
import type { NativeRouteProps } from "./registry";
import { ProseSection } from "./Prose";

export default function ContactPage(p: NativeRouteProps) {
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setBusy(true);
    setStatus("Sending…");
    try {
      const res = await fetch("/api/_site/contact", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: String(data.get("email") || ""),
          message: String(data.get("message") || ""),
          name: String(data.get("name") || ""),
          path: "/contact/",
        }),
      });
      if (!res.ok) throw new Error(String(res.status));
      setStatus("Message stored. The site owner can reply to the address you left.");
      form.reset();
    } catch {
      setStatus("The message was not stored. Try again in a moment.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <SiteHeader {...p} />
      <main id="main">
        <Section id="contact" level={1} title={p.content.h1}>
          <p>{p.content.heroText}</p>
          <form className="contact" data-shipsite-contact onSubmit={onSubmit}>
            <label>Name <input name="name" type="text" autoComplete="name" /></label>
            <label>Email <input name="email" type="email" required autoComplete="email" /></label>
            <label>Message <textarea name="message" required rows={6} /></label>
            <button type="submit" className="btn" aria-busy={busy}>{busy ? "Sending…" : "Send message"}</button>
            <p data-shipsite-status role="status" aria-live="polite">{status}</p>
          </form>
        </Section>
          {p.content.sections.map((s) => <ProseSection key={s.id} section={s} />)}
      </main>
      <SiteFooter {...p} />
    </>
  );
}
