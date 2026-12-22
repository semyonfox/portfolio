import type { APIRoute } from 'astro';
import { markdownResponse } from '../lib/markdown';
import { categoryLabels, categoryOrder, people } from '../data/people';
import { researchMap } from '../data/people-research';

const md = `# People

Interesting people, channels, and internet rabbit holes I keep coming back to.

${categoryOrder
  .map((category) =>
    [
      `## ${categoryLabels[category]}`,
      '',
      ...people
        .filter((person) => person.category === category)
        .sort((a, b) => b.weight - a.weight || a.name.localeCompare(b.name))
        .map(
          (person) =>
            `- [${person.name}](${person.links.primary}): ${researchMap[person.slug]?.oneLine ?? person.summary}`,
        ),
    ].join('\n'),
  )
  .join('\n\n')}
`;

export const GET: APIRoute = () => markdownResponse(md);
