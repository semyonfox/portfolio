// nginx sets the headers in production, this one is for astro dev
export const markdownResponse = (markdown: string) =>
  new Response(markdown, {
    headers: { 'Content-Type': 'text/markdown; charset=utf-8' },
  });
