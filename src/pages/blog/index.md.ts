import type { APIRoute } from 'astro';
import { markdownResponse } from '../../lib/markdown';
import { getPosts, longDate } from '../../lib/content';

export const GET: APIRoute = async () => {
  const posts = await getPosts();

  const md = `# Blog

Thoughts, experiences, and things I've learned. ${posts.length} posts.

${posts
  .map(
    (p) =>
      `## [${p.data.title}](/blog/${p.id})\n\n${longDate(p.data.date)} · ${p.data.author}\n\n${p.data.description}`,
  )
  .join('\n\n')}
`;

  return markdownResponse(md);
};
