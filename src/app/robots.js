import { siteUrl } from '@/lib/site-url';

export default function robots() {
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/admin', '/api', '/purchase', '/checkout'] },
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
