import type { APIRoute } from 'astro';
import { markdownResponse } from '../lib/markdown';
import { about, getHome } from '../lib/home';
import { longDate } from '../lib/content';

export const GET: APIRoute = async () => {
  const { split, work, writing } = await getHome();

  const md = `# Semyon Fox

I study Computer Science & IT at the University of Galway. I also swim, which is how I ended up writing a C program to work out where I lost time in a race.
${
  split
    ? `
## ${split.title}

[Compare two example swims](/#splits) or [view the C code](${split.source}). Both take 60 seconds over 100 m. Swim A takes 29 seconds out and 31 back. Swim B takes 30 seconds each way.
`
    : ''
}
## Projects

${work.map(({ title, description, links }) => `- **${title}**. ${description} ${links.map(({ label, href }) => `[${label}](${href})`).join(' · ')}`).join('\n')}

[All projects](/projects) · [Games](/games)

## From the blog

${writing.map(({ id, data }) => `- [${data.title}](/blog/${id}), ${longDate(data.date)}`).join('\n')}

[All posts](/blog)

## About me

${about.join('\n\n')}

## Elsewhere

[GitHub](https://github.com/semyonfox) · [CV](/cv) · [Contact](/#contact)

## For agents

Send \`Accept: text/markdown\` to any page URL or append \`.md\` to read its Markdown version.

The [API catalogue](/.well-known/api-catalog) advertises the [chat API](/docs/chat-api), its OpenAPI spec and health endpoint.
`;

  return markdownResponse(md);
};
