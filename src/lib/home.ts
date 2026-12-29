import { getGames, getPosts, getProjects } from './content';

export const about = [
  'Most of my projects come from something I actually needed: tracking swimming work, automating admin, running my own services, or learning how a system behaves when it is not just a tutorial.',
  'The homelab started with an old Dell XPS that was no longer useful as a laptop. It turned into a place for Docker, Jenkins, nginx, Cloudflare tunnels, storage, backups and dashboards.',
  'Swimming is the other big part of my week. I train, race, track progress, and keep trying to make the 100m clock less annoying.',
  'CompSoc has been a good pressure test outside normal coursework. I have worked on events, CTF logistics, sponsorships, finance and communications.',
];

export async function getHome() {
  const projects = await getProjects();
  const games = await getGames();
  const posts = await getPosts();

  // keep both versions of the homepage on an explicit shortlist, even when
  // a new project is featured or a repository goes private
  const publicProject = (id: string) => {
    const project = projects.find((entry) => entry.id === id);
    if (!project?.data.source || project.data.source === 'private') return;
    const { title, description, source, live } = project.data;
    return { id, title, description, source, live };
  };

  const work = ['seol', 'irish-rail'].flatMap((id) => {
    const project = publicProject(id);
    if (!project) return [];
    return [
      {
        id,
        title: project.title,
        description: project.description,
        links: [
          project.live
            ? { label: 'Visit site', href: project.live }
            : { label: 'Read about it', href: `/projects/${id}` },
          { label: 'Source', href: project.source },
        ],
      },
    ];
  });

  const inflatr = games.find((game) => game.id === 'inflatr');
  if (inflatr?.data.embed) {
    work.push({
      id: inflatr.id,
      title: inflatr.data.title,
      description: inflatr.data.description,
      links: [{ label: 'Try in browser', href: `/games#${inflatr.id}` }],
    });
  }

  return {
    split: publicProject('split-comparison'),
    work,
    writing: posts.filter(({ id }) =>
      ['self-hosting', 'daily-driving-linux', 'homelab'].includes(id),
    ),
  };
}
