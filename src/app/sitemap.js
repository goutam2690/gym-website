import { siteUrl } from '@/lib/site-url';

const PAGES = ['', '/about', '/memberships', '/trainers', '/gallery', '/reviews', '/faqs', '/contact'];

export default function sitemap() {
  return PAGES.map((path) => ({ url: siteUrl() + path, changeFrequency: 'weekly', priority: path ? 0.7 : 1 }));
}
