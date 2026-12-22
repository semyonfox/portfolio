import type { APIRoute, GetStaticPaths } from 'astro';
import { getCollection, type CollectionEntry } from 'astro:content';
import { markdownResponse } from '../../lib/markdown';

export const getStaticPaths: GetStaticPaths = async () => {
  const projects = await getCollection('projects');
  return projects.map((project) => ({
    params: { id: project.id },
    props: { project },
  }));
};

export const GET: APIRoute<{ project: CollectionEntry<'projects'> }> = ({
  props: { project },
}) => {
  const { data } = project;
  const facts = [
    `Stack: ${data.tags.join(', ')}`,
    data.live && `Live: ${data.live}`,
    data.demo && `Demo: ${data.demo}`,
    ...data.downloads.map((file) => `${file.label}: ${file.url}`),
  ].filter(Boolean);

  return markdownResponse(
    [`# ${data.title}`, data.description, facts.join('\n'), project.body]
      .filter(Boolean)
      .join('\n\n') + '\n',
  );
};
