import Image from 'next/image';

const OPTIMIZED = /^(\/(?!\/)|https:\/\/(images\.unsplash\.com|res\.cloudinary\.com)\/)/;

/** Admins can paste image links from any host; only known hosts go through the Next.js optimizer. */
export function Img({ src, alt = '', ...props }) {
  if (!src) return null;
  return <Image src={src} alt={alt} unoptimized={!OPTIMIZED.test(src)} {...props} />;
}
