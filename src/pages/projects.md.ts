import type { APIRoute } from 'astro';
import { markdownResponse } from '../lib/markdown';
import type { CollectionEntry } from 'astro:content';
import { getProjectGroups, hasInstallSteps } from '../lib/content';
import { sourceLine } from '../lib/source';

export const GET: APIRoute = async () => {
  const { selected, interactiveGames, personal, academic } =
    await getProjectGroups();

  const renderProject = (project: CollectionEntry<'projects'>) => {
    const links = [
      project.data.source ? sourceLine(project.data.source) : null,
      project.data.live ? `Live: ${project.data.live}` : null,
      project.data.demo ? `Demo: ${project.data.demo}` : null,
      project.data.downloads.length || hasInstallSteps(project)
        ? `Install: /projects/${project.id}`
        : null,
    ]
      .filter(Boolean)
      .join(' · ');
    return [
      `### [${project.data.title}](/projects/${project.id})${project.data.featured ? ' (featured)' : ''}`,
      '',
      project.data.description,
      '',
      `Stack: ${project.data.tags.join(', ')}`,
      links || null,
    ]
      .filter((line) => line !== null)
      .join('\n');
  };

  const renderGame = (game: CollectionEntry<'games'>) => {
    const links = [
      game.data.embed ? `Open: /games#${game.id}` : null,
      game.data.source ? sourceLine(game.data.source) : null,
      game.data.noEmbed ? `Availability: ${game.data.noEmbed}` : null,
    ]
      .filter(Boolean)
      .join(' · ');
    return [
      `### ${game.data.title}`,
      '',
      game.data.description,
      '',
      `Tech: ${game.data.tech}`,
      links || null,
    ]
      .filter((line) => line !== null)
      .join('\n');
  };

  const count =
    selected.length +
    interactiveGames.length +
    personal.length +
    academic.length;
  const markdown = `# Projects

Software for swimming, study, chess, games and the systems that run them. ${count} distinct entries.

## Selected work (${selected.length})

${selected.map(renderProject).join('\n\n')}

## Games and interactive tools (${interactiveGames.length})

${interactiveGames.map(renderGame).join('\n\n')}

## More personal projects (${personal.length})

${personal.map(renderProject).join('\n\n')}

## Coursework and team projects (${academic.length})

${academic.map(renderProject).join('\n\n')}
`;

  return markdownResponse(markdown);
};
