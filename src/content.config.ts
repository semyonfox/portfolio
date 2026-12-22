import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

// one field, so a page can't link a private repo by forgetting to check a flag
const source = z.union([z.literal('private'), z.url()]).optional();

const blog = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/blog' }),
  schema: z.object({
    title: z.string(),
    date: z.string(),
    author: z.string(),
    description: z.string(),
    tags: z.array(z.string()).default([]),
  }),
});

const projects = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/projects' }),
  schema: ({ image }) =>
    z.strictObject({
      title: z.string(),
      description: z.string(),
      tags: z.array(z.string()),
      category: z.enum(['personal', 'academic']).default('personal'),
      source,
      live: z.string().optional(),
      demo: z.string().optional(),
      downloads: z
        .array(z.object({ label: z.string(), url: z.string() }))
        .default([]),
      image: image().optional(),
      spotlight: z.boolean().default(false),
      featured: z.boolean().default(false),
      order: z.number().default(0),
    }),
});

const games = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/games' }),
  schema: z.strictObject({
    title: z.string(),
    description: z.string(),
    tech: z.string(),
    source,
    embed: z.string().optional(),
    noEmbed: z.string().optional(),
    download: z.string().optional(),
    displayWidth: z.number().optional(),
    displayHeight: z.number().optional(),
    thumbnail: z.string().optional(),
    order: z.number().default(0),
  }),
});

export const collections = { blog, projects, games };
