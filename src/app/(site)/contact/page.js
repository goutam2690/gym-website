import { Clock, Mail, MapPin, Phone } from 'lucide-react';
import { PageIntro } from '@/components/site/PageIntro';
import { ContactForm } from '@/components/site/PublicForms';
import { pageMetadata } from '@/lib/page-metadata';
import { siteSettings } from '@/lib/public-data';

export const generateMetadata = pageMetadata('contact', 'Contact');

const Row = ({ icon: Icon, label, children }) => (
  <div className="flex gap-4 border-t border-line py-5">
    <Icon className="mt-0.5 size-5 shrink-0 text-ember" aria-hidden />
    <div><dt className="text-sm text-ash">{label}</dt><dd className="mt-1 leading-relaxed">{children}</dd></div>
  </div>
);

export default async function ContactPage() {
  const { contact, social } = await siteSettings();
  const map = contact.mapEmbedUrl || (contact.address && `https://www.google.com/maps?q=${encodeURIComponent(contact.address)}&output=embed`);
  const links = [['Instagram', social.instagram], ['Facebook', social.facebook], ['YouTube', social.youtube], ['X', social.x]].filter(([, url]) => url);
  return (
    <>
      <PageIntro title="Come and see the floor" text="Ask a question or book a look around. We reply during opening hours." />
      <section className="section wrap grid gap-16 lg:grid-cols-[1.4fr_1fr] lg:gap-24">
        <div>
          <h2 className="display mb-8 text-3xl">Send a message</h2>
          <ContactForm />
        </div>
        <dl className="self-start border-b border-line">
          {contact.address && <Row icon={MapPin} label="Address">{contact.address}</Row>}
          {contact.phone && <Row icon={Phone} label="Phone"><a className="hover:text-ember" href={`tel:${contact.phone.replace(/\s/g, '')}`}>{contact.phone}</a></Row>}
          {contact.email && <Row icon={Mail} label="Email"><a className="hover:text-ember" href={`mailto:${contact.email}`}>{contact.email}</a></Row>}
          {contact.hours.length > 0 && (
            <Row icon={Clock} label="Opening hours">
              {contact.hours.map((h) => <span key={h.days} className="flex flex-wrap justify-between gap-x-8"><span>{h.days}</span><span className="tabular-nums">{h.time}</span></span>)}
            </Row>
          )}
          {links.length > 0 && (
            <div className="flex flex-wrap gap-x-6 gap-y-2 border-t border-line py-5">
              {links.map(([label, url]) => <dd key={label}><a href={url} target="_blank" rel="noreferrer" className="underline decoration-ember underline-offset-4 hover:text-ember">{label}</a></dd>)}
            </div>
          )}
        </dl>
      </section>
      {map && <iframe src={map} title="Map showing the gym" loading="lazy" referrerPolicy="no-referrer-when-downgrade" className="h-104 w-full border-0 border-t border-line grayscale" />}
    </>
  );
}
