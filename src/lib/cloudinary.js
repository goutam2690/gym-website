import { v2 as cloudinary } from 'cloudinary';
import { ApiError } from './errors.js';

export const cloudinaryConfigured = () =>
  Boolean(process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET);

const configure = () =>
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true,
  });

/** Lets the browser upload straight to Cloudinary, so large videos never pass through our server. */
export function signUpload(folder, resourceType) {
  if (!cloudinaryConfigured()) throw new ApiError(503, 'Uploads need Cloudinary keys. You can paste an image link instead.');
  configure();
  const params = {
    folder: `gym/${folder}`,
    timestamp: Math.floor(Date.now() / 1000),
    allowed_formats: resourceType === 'video' ? 'mp4,webm,mov' : 'jpg,jpeg,png,webp,avif',
  };
  return {
    url: `https://api.cloudinary.com/v1_1/${process.env.CLOUDINARY_CLOUD_NAME}/${resourceType}/upload`,
    fields: {
      ...params,
      api_key: process.env.CLOUDINARY_API_KEY,
      signature: cloudinary.utils.api_sign_request(params, process.env.CLOUDINARY_API_SECRET),
    },
  };
}

/** Best effort: a leftover file is harmless, a failed delete request is not worth failing the action for. */
export async function deleteAsset(publicId, resourceType = 'image') {
  if (!publicId || !cloudinaryConfigured()) return;
  configure();
  await cloudinary.uploader
    .destroy(publicId, { resource_type: resourceType, invalidate: true })
    .catch((error) => console.error('[cloudinary]', error.message));
}
