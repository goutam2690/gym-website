import { z } from 'zod';
import { adminRoute, json, readJson } from '@/lib/api';
import { signUpload } from '@/lib/cloudinary';

const schema = z.object({
  folder: z.enum(['gallery', 'trainers', 'reviews', 'site']),
  resourceType: z.enum(['image', 'video']),
});

export const POST = adminRoute('content', async (req) => {
  const { folder, resourceType } = schema.parse(await readJson(req));
  return json(signUpload(folder, resourceType));
});
