import { siteSettings } from './public-data.js';

/** SEO title and description for an inner page, editable in Admin > Website content > SEO. */
export const pageMetadata = (key, fallbackTitle) => async () => {
  const { seo } = await siteSettings();
  return { title: seo[`${key}Title`] || fallbackTitle, description: seo[`${key}Description`] || seo.description };
};
