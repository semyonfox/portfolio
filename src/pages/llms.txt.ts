import type { APIRoute } from 'astro';
import { getPosts, getProjectGroups } from '../lib/content';

export const GET: APIRoute = async () => {
  const { selected } = await getProjectGroups();
  const posts = await getPosts();

  return new Response(`# Semyon Fox

> Personal portfolio of Semyon Fox, a developer, swimmer and self-hosting enthusiast. It covers projects, technical writing, games and a CV.

The site permits crawling. Its full crawl policy and sitemap are at https://semyon.ie/robots.txt and https://semyon.ie/sitemap-index.xml.

## Core pages

- [Home](https://semyon.ie/): introduction and featured work
- [Projects](https://semyon.ie/projects): software, homelab, and university projects
- [Blog](https://semyon.ie/blog): technical writing
- [CV](https://semyon.ie/cv): experience, education, and skills
- [Games](https://semyon.ie/games): playable projects
- [Chat API documentation](https://semyon.ie/docs/chat-api): public API reference
- [Privacy](https://semyon.ie/privacy): privacy information

## Selected technical work

${selected
  .map(
    ({ id, data }) =>
      `- [${data.title}](https://semyon.ie/projects/${id}): ${data.description}`,
  )
  .join('\n')}

## Writing

${posts
  .map(
    ({ id, data }) =>
      `- [${data.title}](https://semyon.ie/blog/${id}): ${data.description}`,
  )
  .join('\n')}

## Machine-readable content

Most human-facing pages support Markdown content negotiation: request the page with \`Accept: text/markdown\` to receive its Markdown representation where available. The sitemap is the authoritative complete URL inventory.
`);
};
