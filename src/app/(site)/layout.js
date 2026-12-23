import { Footer } from '@/components/site/Footer';
import { Header } from '@/components/site/Header';
import { MotionProvider } from '@/components/site/Motion';
import { siteSettings } from '@/lib/public-data';

// Content is managed in the admin panel, so every page reads it at request time.
export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  const { seo, general } = await siteSettings();
  return {
    title: { default: seo.title, template: `%s | ${general.siteName}` },
    description: seo.description,
    openGraph: { siteName: general.siteName, type: 'website', ...(seo.image && { images: [seo.image] }) },
  };
}

export default async function SiteLayout({ children }) {
  const settings = await siteSettings();
  return (
    <MotionProvider>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:bg-ember focus:px-4 focus:py-2 focus:text-ink">Skip to content</a>
      <Header siteName={settings.general.siteName} logoUrl={settings.general.logoUrl} />
      <main id="main">{children}</main>
      <Footer settings={settings} />
    </MotionProvider>
  );
}
