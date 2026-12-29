// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import preact from '@astrojs/preact';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://semyon.ie',
  // both projects were renamed
  redirects: {
    '/projects/tokentelemetry': '/projects/dagda',
    '/projects/foghlaim': '/projects/gaelbeo',
  },
  integrations: [preact(), sitemap()],
  vite: {
    plugins: [tailwindcss()],
  },
});
