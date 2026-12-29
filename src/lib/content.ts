import { getCollection, type CollectionEntry } from 'astro:content';
import { selectedProjectIds } from '../data/project-display';

export const getPosts = async () =>
  (await getCollection('blog')).sort(
    (a, b) => new Date(b.data.date).getTime() - new Date(a.data.date).getTime(),
  );

export const getProjects = async () =>
  (await getCollection('projects')).sort((a, b) => a.data.order - b.data.order);

export const getGames = async () =>
  (await getCollection('games')).sort((a, b) => a.data.order - b.data.order);

// the projects page and its markdown twin list each entry once, so a game with
// its own project page shows up under selected work or games, never both
export async function getProjectGroups() {
  const projects = await getProjects();
  const games = await getGames();
  const projectById = new Map(projects.map((project) => [project.id, project]));
  const selected = selectedProjectIds.map((id) => {
    const project = projectById.get(id);
    if (!project) throw new Error(`Selected project is missing: ${id}`);
    return project;
  });

  const selectedIds = new Set<string>(selectedProjectIds);
  const interactiveGames = games.filter((game) => !selectedIds.has(game.id));
  const shownIds = new Set([
    ...selectedIds,
    ...interactiveGames.map((game) => game.id),
  ]);
  const remaining = projects.filter((project) => !shownIds.has(project.id));

  return {
    projectById,
    selected,
    interactiveGames,
    personal: remaining.filter(({ data }) => data.category === 'personal'),
    academic: remaining.filter(({ data }) => data.category === 'academic'),
  };
}

// projects without a file to download explain how to install them in the body
export const hasInstallSteps = ({ body }: CollectionEntry<'projects'>) =>
  /^## Install$/m.test(body ?? '');

export const longDate = (date: string) =>
  new Date(date).toLocaleDateString('en-IE', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
