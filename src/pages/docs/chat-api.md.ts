import type { APIRoute } from 'astro';
import { markdownResponse } from '../../lib/markdown';
import { renderChatApiMarkdown } from '../../data/chatApiDocs';

export const GET: APIRoute = async () => {
  const md = renderChatApiMarkdown();

  return markdownResponse(md);
};
