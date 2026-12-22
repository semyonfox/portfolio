import type { APIRoute } from 'astro';
import { markdownResponse } from '../lib/markdown';

const md = `# 404 — not found

Nothing here. Try one of these:

- [Home](https://semyon.ie/)
- [Projects](https://semyon.ie/projects)
- [Blog](https://semyon.ie/blog)
- [CV](https://semyon.ie/cv)
- [Chat API docs](https://semyon.ie/docs/chat-api)
`;

export const GET: APIRoute = async () => markdownResponse(md);
