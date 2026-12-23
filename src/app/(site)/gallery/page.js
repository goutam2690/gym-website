import { Gallery } from '@/components/site/Gallery';
import { PageIntro } from '@/components/site/PageIntro';
import { pageMetadata } from '@/lib/page-metadata';
import { publishedGallery, siteSettings } from '@/lib/public-data';

export const generateMetadata = pageMetadata('gallery', 'Gallery');

export default async function GalleryPage() {
  const [items, { galleryCategories }] = await Promise.all([publishedGallery(), siteSettings()]);
  return (
    <>
      <PageIntro title="Inside the gym" text="The floor, the kit and the people who use it." />
      <section className="section wrap"><Gallery items={items} categories={galleryCategories} /></section>
    </>
  );
}
