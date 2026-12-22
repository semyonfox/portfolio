import type { APIRoute } from 'astro';
import { markdownResponse } from '../lib/markdown';

export const GET: APIRoute = async () => {
  const md = `# Gallery

A curated gallery is being assembled. No images are published yet.
`;

  return markdownResponse(md);
};
