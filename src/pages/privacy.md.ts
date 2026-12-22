import type { APIRoute } from 'astro';
import { markdownResponse } from '../lib/markdown';
import { renderPrivacyMarkdown } from '../data/privacy';

export const GET: APIRoute = async () => {
  const md = renderPrivacyMarkdown();

  return markdownResponse(md);
};
