import type { APIRoute } from 'astro';
import { markdownResponse } from '../lib/markdown';
import { getGames } from '../lib/content';
import { sourceLine } from '../lib/source';

export const GET: APIRoute = async () => {
  const games = await getGames();

  const md = `# Games and apps

Games, simulations, and interactive experiments. ${games.length} entries.

${games
  .map((g) => {
    const links = [
      g.data.source ? sourceLine(g.data.source) : null,
      g.data.embed ? `Play: /games#${g.id}` : null,
      g.data.noEmbed ? `Availability: ${g.data.noEmbed}` : null,
    ]
      .filter(Boolean)
      .join(' · ');
    return [
      `## ${g.data.title}`,
      '',
      g.data.description,
      '',
      `Tech: ${g.data.tech}`,
      links || null,
    ]
      .filter((s) => s !== null)
      .join('\n');
  })
  .join('\n\n')}
`;

  return markdownResponse(md);
};
