import { SiteHeader, SiteFooter } from '../site/SiteChrome';
import type { PageProps } from './HomePage';
import { LegalPage } from './PageBody';

export default function PrivacyPage({ route, content, config }: PageProps) {
  return (
    <>
      <SiteHeader route={route} config={config} />
      <main id="main">
        <LegalPage content={content} />
      </main>
      <SiteFooter config={config} />
    </>
  );
}
