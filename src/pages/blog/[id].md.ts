import type { APIRoute, GetStaticPaths } from 'astro';
import { markdownResponse } from '../../lib/markdown';
import { getCollection, type CollectionEntry } from 'astro:content';

export const getStaticPaths: GetStaticPaths = async () => {
  const posts = await getCollection('blog');
  return posts.map((post) => ({ params: { id: post.id }, props: { post } }));
};

export const GET: APIRoute<{ post: CollectionEntry<'blog'> }> = async ({
  props: { post },
}) => {
  const fm = [
    '---',
    `title: ${JSON.stringify(post.data.title)}`,
    `date: ${post.data.date}`,
    `author: ${JSON.stringify(post.data.author)}`,
    `description: ${JSON.stringify(post.data.description)}`,
    `tags: ${JSON.stringify(post.data.tags)}`,
    `canonical: https://semyon.ie/blog/${post.id}`,
    '---',
    '',
  ].join('\n');

  const md = fm + (post.body ?? '');

  return markdownResponse(md);
};
