import Link from 'next/link';
import { NAV } from './nav';
import { Wordmark } from './Wordmark';

const SOCIAL = [['instagram', 'Instagram'], ['facebook', 'Facebook'], ['youtube', 'YouTube'], ['x', 'X']];
const linkClass = 'text-ash transition-colors hover:text-chalk';

export function Footer({ settings }) {
  const { general, contact, social, footer } = settings;
  const links = SOCIAL.filter(([key]) => social[key]);
  return (
    <footer className="border-t border-line bg-coal">
      <div className="wrap grid gap-12 py-16 sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1.2fr_1fr]">
        <div className="max-w-xs space-y-4">
          <Wordmark name={general.siteName} logoUrl={general.logoUrl} />
          <p className="text-ash">{footer.text || general.tagline}</p>
        </div>
        <nav aria-label="Footer" className="grid content-start gap-2.5">
          {[...NAV, ['/faqs', 'FAQs']].map(([href, label]) => <Link key={href} href={href} className={linkClass}>{label}</Link>)}
        </nav>
        <address className="grid content-start gap-2.5 not-italic">
          {contact.address && <span className="text-ash">{contact.address}</span>}
          {contact.phone && <a className={linkClass} href={`tel:${contact.phone.replace(/\s/g, '')}`}>{contact.phone}</a>}
          {contact.email && <a className={linkClass} href={`mailto:${contact.email}`}>{contact.email}</a>}
        </address>
        {links.length > 0 && (
          <div className="grid content-start gap-2.5">
            {links.map(([key, label]) => <a key={key} href={social[key]} target="_blank" rel="noreferrer" className={linkClass}>{label}</a>)}
          </div>
        )}
      </div>
      <div className="wrap border-t border-line py-6 text-sm text-ash">
        {footer.copyright || `© ${new Date().getFullYear()} ${general.siteName}`}
      </div>
    </footer>
  );
}
